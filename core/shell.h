#pragma once
#include "threads.h"
#include "workload.h"
#include <cstdio>
#include <sstream>

struct Stats { double avg = 0, emerg = 0, cost = 0; int max = 0, diverted = 0, done = 0, util = 0; };
inline Stats statsOf(const Kernel& k) {
    Stats s; int n = 0, e = 0;
    for (auto& f : k.flights) {
        s.avg += f.wait; n++; s.max = std::max(s.max, f.wait);
        if (f.emergency()) { s.emerg += f.wait; e++; }
        s.diverted += f.state == State::Diverted; s.done += f.state == State::Done;
    }
    if (n) s.avg /= n;
    if (e) s.emerg /= e;
    s.cost = k.cost();
    s.util = k.now ? 100 * k.busyTicks / (Kernel::RUNWAYS * k.now) : 0;
    return s;
}

class Shell {
    std::unique_ptr<IScheduler> sched = makeScheduler("priority");
    unsigned seed = 1;                 // seed and mode of the workload currently loaded
    Mode mode = Mode::Mixed;
    static std::string fmt(const char* f, auto... a) {
        char b[256]; std::snprintf(b, sizeof b, f, a...); return b;
    }
    int gen = 0;                       // bumped on every load, so a client can tell a new run began
    void load(std::vector<Flight> w, Vec res = {4, 3, 2}) {
        gen++;
        bool b = k ? k->bankers : true;
        std::string fit = k ? k->mem.fit : "best";
        k = std::make_unique<ThreadedKernel>(std::move(w));
        k->sched = sched.get(); k->bankers = b; k->mem.fit = fit; k->rm.setTotal(res);
    }
    void setSched(const std::string& s) { sched = makeScheduler(s); k->sched = sched.get(); }
    std::string run(int n) {
        size_t seen = k->log.size();
        for (int i = 0; i < n && !k->finished(); i++) k->tick();
        std::string out;
        for (size_t i = std::min(seen, k->log.size()); i < k->log.size(); i++) out += k->log[i] + "\n";
        return out;
    }
public:
    std::unique_ptr<ThreadedKernel> k;
    bool quit = false;
    Shell() { load(makeWorkload(seed, mode)); }
    const char* schedName() const { return sched->name(); }
    const IScheduler* scheduler() const { return sched.get(); }
    int generation() const { return gen; }
    unsigned workloadSeed() const { return seed; }
    Mode workloadMode() const { return mode; }
    std::string exec(const std::string& line);
};
