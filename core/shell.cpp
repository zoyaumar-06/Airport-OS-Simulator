#include "shell.h"

std::string Shell::exec(const std::string& line) {
    std::istringstream in(line);
    std::string cmd, arg, arg2; in >> cmd >> arg >> arg2;
    auto num = [&](int d) { try { return std::stoi(arg); } catch (...) { return d; } };

    if (cmd == "help") return
        "run N | ps | kill PID | emergency | sched fcfs|sjf|rr|priority|ai|auto\n"
        "banker on|off | aging on|off | detect | recover | race\n"
        "mem [best|worst|next] | disk | stats | compare [runs] [rush|quiet|mixed]\n"
        "workload rush|quiet|mixed | scenario mutex|preempt|deadlock|starvation\n"
        "reset [seed] [rush|quiet|mixed] | exit\n";
    if (cmd == "run")   return run(num(1));
    if (cmd == "reset") {                       // reset [seed] [mode], in either order
        for (auto* a : {&arg, &arg2}) {
            Mode m;
            if (parseMode(*a, m)) mode = m;
            else if (!a->empty()) try { seed = std::stoul(*a); } catch (...) {}
        }
        load(makeWorkload(seed, mode));
        return fmt("new workload loaded (seed %u, %s)\n", seed, modeName(mode));
    }
    if (cmd == "workload") {
        if (!parseMode(arg, mode)) return "usage: workload rush|quiet|mixed\n";
        load(makeWorkload(seed, mode));
        return fmt("workload %s loaded (seed %u)\n", modeName(mode), seed);
    }
    if (cmd == "exit")  { quit = true; return ""; }
    if (cmd == "sched") {
        if (!makeScheduler(arg)) return "unknown scheduler\n";
        setSched(arg); return std::string("scheduler = ") + sched->name() + "\n";
    }
    if (cmd == "banker") {
        k->bankers = arg != "off";
        return "banker's check " + std::string(k->bankers ? "on\n" : "OFF\n");
    }
    if (cmd == "aging") {
        auto* p = dynamic_cast<PriorityAging*>(sched.get());
        if (!p) return "aging applies to the priority scheduler\n";
        p->aging = arg != "off"; return std::string("aging ") + (p->aging ? "on\n" : "OFF\n");
    }
    if (cmd == "ps") {
        std::string s = " PID TYPE CLASS     STATE     WAIT FUEL HOLDS\n";
        for (auto& f : k->flights) if (!f.over()) {
            std::string h;
            for (int r = 0; r < NRES; r++) if (f.held[r]) h += std::string(NAME_RES[r]) + " ";
            s += fmt("%4d  %-4s %-9s %-8s %4d %4d %s\n", f.pid, f.arrival() ? "ARR" : "DEP",
                     NAME_CLS[(int)f.cls], NAME_STATE[(int)f.state], f.wait,
                     f.arrival() ? f.fuel : 0, h.c_str());
        }
        return s;
    }
    if (cmd == "kill") return k->kill(num(-1)) ? "killed\n"
                              : "cannot kill (no such flight, or it is on the runway)\n";
    if (cmd == "emergency") {
        k->inject(flight(k->now, Type::Arrival, Cls::Emergency, 10));
        return "emergency inbound\n";
    }
    if (cmd == "detect" || cmd == "recover") {
        auto dl = cmd == "detect" ? k->rm.deadlocked(k->flights) : k->recover();
        if (dl.empty()) return "no deadlock\n";
        std::string s = "DEADLOCK between";
        for (int p : dl) s += " F" + std::to_string(p);
        return s + (cmd == "recover" ? fmt(" -> F%d rolled back\n", dl.back()) : "\n");
    }
    if (cmd == "race") return fmt("runway collisions: %d without mutex, %d with mutex\n",
                                  raceDemo(false), raceDemo(true));
    if (cmd == "mem") {
        if (arg == "best" || arg == "worst" || arg == "next") k->mem.fit = arg;
        auto& m = k->mem;
        std::string s = fmt("%s fit: free %d KB, largest hole %d KB, external fragmentation %d%%\n",
                            m.fit.c_str(), m.freeKB(), m.largest(), m.fragmentation());
        for (auto& b : m.blocks)
            s += b.pid < 0 ? fmt("[hole %d] ", b.size) : fmt("[F%d %d] ", b.pid, b.size);
        return s + "\n";
    }
    if (cmd == "disk") {
        std::string s = "head at 50, requests:";
        for (int c : k->diskQueue) s += " " + std::to_string(c);
        for (auto a : {"FCFS", "SCAN", "C-SCAN", "LOOK"})
            s += fmt("\n%-7s %4d cylinders", a, headMovement(a, 50, k->diskQueue));
        return s + "\n";
    }
    if (cmd == "stats") {
        Stats s = statsOf(*k);
        return fmt("%s: avg wait %.1f, max wait %d, emergency wait %.1f, "
                   "done %d, diverted %d, runway use %d%%, violations %d\n",
                   sched->name(), s.avg, s.max, s.emerg, s.done, s.diverted, s.util, k->violations);
    }
    if (cmd == "compare") {                     // compare [runs] [mode], in either order
        int runs = 200; Mode cm = mode;
        for (auto* a : {&arg, &arg2}) {
            Mode m;
            if (parseMode(*a, m)) cm = m;
            else if (!a->empty()) try { runs = std::stoi(*a); } catch (...) {}
        }
        std::string out = fmt("%d %s workloads  avg wait  max wait  emerg wait  diverted  cost\n",
                              runs, modeName(cm));
        for (auto n : {"fcfs", "sjf", "rr", "priority", "ai", "auto"}) {
            Stats t; auto sc = makeScheduler(n);
            for (int i = 0; i < runs; i++) {    // seeds never used in training
                sc = makeScheduler(n);          // fresh scheduler per run (auto and RR keep state)
                Kernel q; q.workload = makeWorkload(900000 + i, cm); q.sched = sc.get(); q.logging = false;
                while (!q.finished()) q.tick();
                Stats s = statsOf(q);
                t.avg += s.avg; t.max += s.max; t.emerg += s.emerg;
                t.diverted += s.diverted; t.cost += s.cost;
            }
            out += fmt("%-22s %8.2f %8.1f %10.2f %8.2f %6.0f\n", sc->name(), t.avg / runs,
                       double(t.max) / runs, t.emerg / runs, double(t.diverted) / runs, t.cost / runs);
        }
        return out;
    }
    if (cmd == "scenario") {
        Type A = Type::Arrival, D = Type::Departure;
        Cls S = Cls::Scheduled, C = Cls::Cargo, E = Cls::Emergency;
        std::vector<Flight> w;
        if (arg == "mutex") for (int i = 0; i < 4; i++) w.push_back(flight(0, A, S));
        else if (arg == "preempt") w = {flight(0, A, S), flight(0, A, S), flight(1, A, E, 8)};
        else if (arg == "deadlock") {           // 2 gates and 2 crews only
            load({flight(0, A, S), flight(0, A, S), flight(5, D, S), flight(5, D, S)}, {2, 2, 1});
            return "loaded: 2 arrivals (gate first) and 2 departures (crew first)\n";
        } else if (arg == "starvation") {
            w = {flight(0, A, C, 999), flight(0, A, S, 999), flight(0, A, S, 999)};
            for (int t = 0; t < 120; t += 2) w.insert(w.end(), {flight(t, A, S, 999)});
        } else return "unknown scenario\n";
        load(w);
        return "scenario loaded\n";
    }
    return cmd.empty() ? "" : "unknown command, try help\n";
}
