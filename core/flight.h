#pragma once
#include <array>
#include <string>

enum class Type { Arrival, Departure };
enum class Cls  { Emergency, Scheduled, Cargo };
enum class State { Ready, Cleared, Running, Waiting, Service, Done, Diverted, Killed };
enum Res { GATE, CREW, TRUCK, NRES };
using Vec = std::array<int, NRES>;

// One name per enum value (the guide had no "KILLED", which read past the array).
inline const char* NAME_STATE[] = {"READY","CLEARED","RUNNING","WAITING",
                                   "SERVICE","DONE","DIVERTED","KILLED"};
inline const char* NAME_CLS[]   = {"EMERGENCY","SCHEDULED","CARGO"};
inline const char* NAME_RES[]   = {"gate","crew","truck"};

struct Flight {                       // the process control block (PCB)
    int  pid = -1;
    Type type = Type::Arrival;
    Cls  cls  = Cls::Scheduled;
    int  arrive = 0;                  // tick at which it enters the system
    int  fuel = 40;                   // ticks it can still circle (arrivals only)
    int  serviceTime = 4;             // ticks at the gate
    int  recordKB = 32, cylinder = 0; // used by the memory and disk modules

    State state = State::Ready;
    int  remaining = 0;               // ticks left in the current stage
    int  runway = -1;
    int  wait = 0;                    // ticks spent in the runway ready queue
    int  gateWait = 0;                // ticks spent blocked on gate/crew/truck
    int  backoff = 0;                 // set on a deadlock victim
    Vec  need{1, 1, 0}, held{0, 0, 0};

    bool arrival()   const { return type == Type::Arrival; }
    bool emergency() const { return cls == Cls::Emergency; }
    bool over()      const { return state >= State::Done; }
    int  runwayTime()   const { return arrival() ? 3 : 2; }
    int  approachTime() const { return arrival() ? 2 : 1; }
    // Arrivals take gate -> crew; departures take crew -> gate.
    // The opposite order is what makes a deadlock possible.
    int nextResource() const {
        static const int A[] = {GATE, CREW, TRUCK}, D[] = {CREW, GATE, TRUCK};
        for (int r : (arrival() ? A : D)) if (held[r] < need[r]) return r;
        return -1;
    }
    std::string name() const { return "F" + std::to_string(pid); }
};
