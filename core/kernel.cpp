#include "kernel.h"

void Kernel::say(const std::string& s) {
    if (!logging) return;
    log.push_back("[" + std::to_string(now) + "] " + s);
    logCount++;
    if (log.size() > 500) log.pop_front();
}
Queue Kernel::readyQueue() const {
    Queue q;
    for (auto& f : flights) if (f.state == State::Ready) q.push_back(&f);
    return q;
}
void Kernel::tick() {
    admit(); preempt(); dispatch(); allocate();
    std::vector<int> active;
    for (auto& f : flights)
        if (f.state == State::Cleared || f.state == State::Running || f.state == State::Service)
            active.push_back(f.pid);
    for (int p : runway) busyTicks += p >= 0 && flights[p].state == State::Running;
    doWork(active);
    advance(); age();
    now++;
}
bool Kernel::enter(Flight f) {                    // create the process
    f.pid = flights.size();
    if (!mem.alloc(f.pid, f.recordKB)) { say("memory full, admission delayed"); return false; }
    f.state = f.arrival() ? State::Ready : State::Waiting;
    flights.push_back(f);
    diskQueue.push_back(f.cylinder);
    if (diskQueue.size() > 8) diskQueue.erase(diskQueue.begin());
    onAdmit(f.pid);
    say(f.name() + " " + NAME_CLS[(int)f.cls] + (f.arrival() ? " arrival" : " departure") + " admitted");
    return true;
}
void Kernel::admit() {
    while (!injected.empty() && enter(injected.back())) injected.pop_back();
    while (true) {
        if (!pending) pending = fetch();
        if (!pending || pending->arrive > now || !enter(*pending)) return;
        pending.reset();
    }
}
// An emergency may take a runway from a flight that is cleared but not yet on it.
void Kernel::preempt() {
    int waiting = 0;
    for (auto* f : readyQueue()) waiting += f->emergency();
    for (int p : runway) waiting -= p < 0;
    for (int r = 0; r < RUNWAYS && waiting > 0; r++) {
        if (runway[r] < 0) continue;
        Flight& f = flights[runway[r]];
        if (f.state != State::Cleared || f.emergency()) continue;
        f.state = State::Ready; f.runway = -1; runway[r] = -1; waiting--;
        say("PREEMPT: " + f.name() + " loses runway " + std::to_string(r + 1) + " to an emergency");
    }
}
void Kernel::dispatch() {
    for (int r = 0; r < RUNWAYS; r++) {
        if (runway[r] >= 0) continue;
        Queue q = readyQueue();
        if (q.empty()) return;
        int pid = forced >= 0 ? forced : sched->pick(q, view());
        forced = -1;
        if (std::string n = sched->takeNote(); !n.empty()) say(n);   // e.g. the auto scheduler's reason
        Flight& f = flights[pid];
        f.state = State::Cleared; f.runway = r; f.remaining = f.approachTime();
        runway[r] = pid;
        say(std::string(sched->name()) + " picks " + f.name() + " for runway " + std::to_string(r + 1));
    }
}
void Kernel::allocate() {
    for (auto& f : flights) {
        if (f.state != State::Waiting) continue;
        if (f.backoff > 0) { f.backoff--; continue; }
        int r = f.nextResource();
        if (r >= 0 && rm.avail[r] > 0) {
            if (!bankers || rm.safeToGrant(flights, f.pid, r)) {
                rm.grant(f, r);
                say(f.name() + " gets a " + NAME_RES[r]);
            } else say("BANKER: " + f.name() + " must wait for a " + NAME_RES[r] + " (unsafe state)");
        }
        if (f.nextResource() < 0) { f.state = State::Service; f.remaining = f.serviceTime; }
    }
}
void Kernel::advance() {
    for (auto& f : flights) {
        if (f.remaining > 0 || f.over()) continue;
        if (f.state == State::Cleared) {
            f.state = State::Running; f.remaining = f.runwayTime();
        } else if (f.state == State::Running) {
            runway[f.runway] = -1; f.runway = -1;
            if (f.arrival()) f.state = State::Waiting; else finish(f, State::Done);
        } else if (f.state == State::Service) {
            rm.releaseAll(f);
            if (f.arrival()) finish(f, State::Done); else f.state = State::Ready;
        }
    }
}
void Kernel::age() {
    for (auto& f : flights) {
        if (f.state == State::Waiting) f.gateWait++;
        if (f.state != State::Ready) continue;
        f.wait++;
        if (f.arrival() && --f.fuel <= 0) finish(f, State::Diverted);
    }
}
void Kernel::finish(Flight& f, State s) {
    f.state = s;
    rm.releaseAll(f);
    mem.release(f.pid);
    onExit(f.pid);
    say(f.name() + " " + NAME_STATE[(int)s]);
}
bool Kernel::kill(int pid) {
    if (pid < 0 || pid >= (int)flights.size() || flights[pid].over()) return false;
    Flight& f = flights[pid];
    if (f.state == State::Running) return false;   // inside its critical section
    if (f.runway >= 0) runway[f.runway] = -1;
    finish(f, State::Killed);
    return true;
}
std::vector<int> Kernel::recover() {
    auto dl = rm.deadlocked(flights);
    if (dl.empty()) return dl;
    Flight& v = flights[dl.back()];                // victim: the newest flight
    rm.releaseAll(v);
    v.backoff = 12;
    say("RECOVERY: " + v.name() + " rolled back, resources released");
    return dl;
}
bool Kernel::finished() {
    if (pending || !injected.empty()) return false;
    if ((pending = fetch())) return false;
    for (auto& f : flights) if (!f.over()) return false;
    return true;
}
double Kernel::cost() const {                      // what the AI learns to minimise
    static const double w[] = {10, 3, 1};
    double c = 0;
    for (auto& f : flights) c += w[(int)f.cls] * f.wait + (f.state == State::Diverted ? 200 : 0);
    return c;
}
