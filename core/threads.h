#pragma once
#include "kernel.h"
#include <atomic>
#include <condition_variable>
#include <mutex>
#include <semaphore>
#include <thread>

// Bounded buffer: the radar thread produces flights, the kernel consumes them.
class Radar {
    static constexpr int N = 8;
    std::array<std::optional<Flight>, N> buf;
    int in = 0, out = 0;
    // N + 1: the destructor releases `empty` once more to unblock the producer.
    std::counting_semaphore<N + 1> empty{N}, full{0};
    std::mutex m;
    std::atomic<bool> stop{false};
    std::thread producer;
    void put(std::optional<Flight> f) {
        empty.acquire();
        { std::lock_guard g(m); buf[in] = std::move(f); in = (in + 1) % N; }
        full.release();
    }
public:
    explicit Radar(std::vector<Flight> w) : producer([this, w = std::move(w)] {
        for (auto& f : w) { if (stop) return; put(f); }
        put(std::nullopt);                        // end-of-stream marker
    }) {}
    std::optional<Flight> get() {
        full.acquire();
        std::optional<Flight> f;
        { std::lock_guard g(m); f = std::move(buf[out]); out = (out + 1) % N; }
        empty.release();
        return f;
    }
    ~Radar() { stop = true; empty.release(); producer.join(); }
};

// Every flight is a std::thread. Each tick the kernel wakes the active ones,
// they do one tick of work, and the kernel waits for all of them (a barrier).
class ThreadedKernel : public Kernel {
    struct Worker { std::thread th; std::condition_variable cv; bool go = false, quit = false; };
    std::vector<std::unique_ptr<Worker>> workers;     // index = PID
    std::mutex m;
    std::condition_variable allDone;
    int running = 0;
    std::array<std::mutex, RUNWAYS> runwayLock;       // the real mutual exclusion
    std::unique_ptr<Radar> radar;
    bool eof = false;

    void flightMain(Worker* w, int pid) {
        std::unique_lock<std::mutex> onRunway;        // held from touchdown to exit
        std::unique_lock lk(m);
        while (true) {
            w->cv.wait(lk, [&] { return w->go || w->quit; });
            if (w->quit) return;
            w->go = false;
            Flight& f = flights[pid];
            if (f.state == State::Running && !onRunway.owns_lock()) {
                // try_lock: failing here would mean two flights on one runway
                onRunway = std::unique_lock(runwayLock[f.runway], std::try_to_lock);
                if (!onRunway.owns_lock()) violations++;
            }
            if (--f.remaining == 0 && onRunway.owns_lock()) onRunway.unlock();
            if (--running == 0) allDone.notify_one();
        }
    }
protected:
    std::optional<Flight> fetch() override {
        if (eof) return std::nullopt;
        auto f = radar->get();
        eof = !f;
        if (f) nextIdx++;      // keeps the base-class copy of the timetable in step (see constructor)
        return f;
    }
    void onAdmit(int pid) override {
        workers.push_back(std::make_unique<Worker>());
        Worker* w = workers.back().get();
        w->th = std::thread([this, w, pid] { flightMain(w, pid); });
    }
    void onExit(int pid) override {
        { std::lock_guard g(m); workers[pid]->quit = true; }
        workers[pid]->cv.notify_one();
        workers[pid]->th.join();
    }
    void doWork(const std::vector<int>& pids) override {
        std::unique_lock lk(m);
        running = pids.size();
        for (int p : pids) { workers[p]->go = true; workers[p]->cv.notify_one(); }
        allDone.wait(lk, [&] { return running == 0; });
    }
public:
    int violations = 0;                               // must stay 0
    // The radar thread delivers the flights. The kernel also keeps the timetable
    // in `workload`, so a look-ahead copy (auto scheduler) still knows which
    // flights are due later; it never reads from the radar.
    explicit ThreadedKernel(std::vector<Flight> w) : radar(std::make_unique<Radar>(w)) {
        workload = std::move(w);
    }
    ~ThreadedKernel() override {
        for (size_t p = 0; p < workers.size(); p++)
            if (workers[p]->th.joinable()) ThreadedKernel::onExit(p);
    }
};

// 8 threads try to use one runway. Returns how often two were on it at once.
inline int raceDemo(bool useMutex) {
    std::atomic<bool> busy{false};
    std::atomic<int> onRunway{0}, collisions{0};
    std::mutex rw;
    auto land = [&] {
        for (int i = 0; i < 300; i++) {
            std::unique_lock lk(rw, std::defer_lock);
            if (useMutex) lk.lock();
            while (busy) std::this_thread::yield();   // check ...
            std::this_thread::yield();                // ... another thread gets in here
            busy = true;                              // ... then act
            if (++onRunway > 1) collisions++;
            std::this_thread::yield();
            --onRunway; busy = false;
        }
    };
    std::vector<std::thread> t;
    for (int i = 0; i < 8; i++) t.emplace_back(land);
    for (auto& x : t) x.join();
    return collisions;
}
