#pragma once
#include "banker.h"
#include "memory_disk.h"
#include "scheduler.h"
#include <cstdio>
#include <deque>
#include <optional>

class Kernel {
public:
    static constexpr int RUNWAYS = 2;
    int now = 0;
    std::vector<Flight> flights;                 // process table, index = PID
    std::array<int, RUNWAYS> runway{-1, -1};     // PID on each runway, -1 = free
    ResourceManager rm;
    Memory mem;
    std::vector<int> diskQueue;
    IScheduler* sched = nullptr;
    bool bankers = true, logging = true;
    int forced = -1;                             // used only when creating training data
    int busyTicks = 0;
    std::deque<std::string> log;
    size_t logCount = 0;                         // lines ever written; gives each line a sequence number

    std::vector<Flight> workload;               // sorted by arrival tick
    size_t nextIdx = 0;                          // how many of them were already taken

    virtual ~Kernel() = default;
    void tick();
    bool finished();
    bool kill(int pid);
    void inject(const Flight& f) { injected.push_back(f); }   // e.g. shell 'emergency'
    std::vector<int> recover();                  // returns the deadlocked PIDs
    Queue readyQueue() const;
    View view() const { return {rm.avail[GATE], this}; }
    double cost() const;
    void say(const std::string& s);

protected:
    // Overridden by ThreadedKernel; the plain versions are fast and copyable.
    virtual std::optional<Flight> fetch() {
        if (nextIdx >= workload.size()) return std::nullopt;
        return workload[nextIdx++];
    }
    virtual void onAdmit(int) {}
    virtual void onExit(int) {}
    virtual void doWork(const std::vector<int>& pids) {
        for (int p : pids) flights[p].remaining--;
    }
private:
    std::optional<Flight> pending;
    std::vector<Flight> injected;
    bool enter(Flight f);
    void admit(); void preempt(); void dispatch(); void allocate();
    void advance(); void age();
    void finish(Flight& f, State s);
};

// ---------------------------------------------------------------------------
// Scheduler factory and the "auto" scheduler. They live here because they need
// the complete Kernel type (auto copies the kernel to look ahead).
// ---------------------------------------------------------------------------
inline std::unique_ptr<IScheduler> makeBaseScheduler(const std::string& s) {
    if (s == "fcfs")     return std::make_unique<FCFS>();
    if (s == "sjf")      return std::make_unique<SJF>();
    if (s == "rr")       return std::make_unique<RoundRobin>();
    if (s == "priority") return std::make_unique<PriorityAging>();
    if (s == "ai")       return std::make_unique<AIScheduler>();
    return nullptr;
}

// Adds the two safety rules (emergencies first, no starvation) to any scheduler.
struct Guarded : IScheduler {
    std::unique_ptr<IScheduler> inner;
    explicit Guarded(std::unique_ptr<IScheduler> s) : inner(std::move(s)) {}
    const char* name() const override { return inner->name(); }
    int pick(const Queue& q, const View& v) override {
        for (auto* f : q) if (f->emergency()) return PriorityAging().pick(q, v);
        for (auto* f : q) if (f->wait >= AIScheduler::STARVE) return FCFS().pick(q, v);
        return inner->pick(q, v);
    }
};

// Every EVERY ticks: copy the kernel, run each candidate LOOKAHEAD ticks ahead,
// read cost(), and use the cheapest candidate until the next check.
struct AutoScheduler : IScheduler {
    static constexpr int EVERY = 10;
    static constexpr int LOOKAHEAD = 80;
    std::string current = "priority";            // algorithm in use now
    std::string reason = "not evaluated yet";    // last human-readable explanation

    const char* name() const override { return "AUTO"; }
    std::string takeNote() override { std::string n; n.swap(note); return n; }

    int pick(const Queue& q, const View& v) override {
        // Re-check when due, or when the clock went back (a reset or a new workload).
        if (v.kernel && (v.kernel->now >= nextEval || v.kernel->now < nextEval - EVERY))
            evaluate(q, *v.kernel);
        if (!active) active = std::make_unique<Guarded>(makeBaseScheduler(current));
        return active->pick(q, v);
    }

private:
    std::unique_ptr<IScheduler> active;
    int nextEval = 0;
    std::string note;

    void evaluate(const Queue& q, const Kernel& k) {
        std::vector<std::string> names{"priority", "fcfs", "sjf", "rr"};
        if (NH > 1) names.push_back("ai");       // only once trained weights exist
        std::vector<double> cost;
        for (auto& n : names) {
            Kernel copy = k;                     // snapshot (plain Kernel part only)
            Guarded s(makeBaseScheduler(n));
            copy.sched = &s; copy.logging = false; copy.forced = -1;
            for (int t = 0; t < LOOKAHEAD && !copy.finished(); t++) copy.tick();
            cost.push_back(copy.cost());
        }
        size_t best = 0, cur = 0;
        for (size_t i = 0; i < names.size(); i++) {
            if (names[i] == current) cur = i;
            if (cost[i] < cost[best]) best = i;
        }
        if (cost[cur] <= cost[best]) best = cur; // ties keep the current choice

        int emerg = 0, lowFuel = 0;
        for (auto* f : q) { emerg += f->emergency(); lowFuel += f->arrival() && f->fuel < 15; }
        char why[96];
        if (emerg)                std::snprintf(why, sizeof why, "%d emergenc%s queued", emerg, emerg == 1 ? "y" : "ies");
        else if (lowFuel)         std::snprintf(why, sizeof why, "%d arrival%s low on fuel", lowFuel, lowFuel == 1 ? "" : "s");
        else if (q.size() >= 6)   std::snprintf(why, sizeof why, "busy queue of %d flights", (int)q.size());
        else                      std::snprintf(why, sizeof why, "light traffic, %d queued", (int)q.size());

        std::string others;
        for (size_t i = 0; i < names.size(); i++) if (i != best) {
            char b[48]; std::snprintf(b, sizeof b, "%s%s %.0f", others.empty() ? "" : ", ", names[i].c_str(), cost[i]);
            others += b;
        }
        char head[160];
        std::snprintf(head, sizeof head, "AUTO: %s %s (%s; cost %.0f vs ",
                      names[best] == current ? "keeping" : "switched to", names[best].c_str(), why, cost[best]);
        reason = std::string(head) + others + ")";
        note = reason;
        if (names[best] != current) { current = names[best]; active.reset(); }
        nextEval = k.now + EVERY;
    }
};

inline std::unique_ptr<IScheduler> makeScheduler(const std::string& s) {
    if (s == "auto") return std::make_unique<AutoScheduler>();
    return makeBaseScheduler(s);
}
