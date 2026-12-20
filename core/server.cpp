// Local HTTP server around the same Shell the terminal uses.
//   POST /exec  body = one shell command  -> its text output
//   GET  /state[?since=N]                 -> JSON snapshot of the whole system
// The server never ticks on its own: the browser sends "run 1" to move time.
#include "shell.h"
#include "third_party/httplib.h"
#include <mutex>

static std::string q(const std::string& s) {          // JSON string with escaping
    std::string o = "\"";
    for (unsigned char c : s) {
        if (c == '"' || c == '\\') { o += '\\'; o += c; }
        else if (c == '\n') o += "\\n";
        else if (c < 0x20) o += ' ';
        else o += c;
    }
    return o + "\"";
}
static std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.2f", v); return b; }
static std::string vec(const Vec& v) {
    return "[" + std::to_string(v[0]) + "," + std::to_string(v[1]) + "," + std::to_string(v[2]) + "]";
}
static std::string ints(const std::vector<int>& v) {
    std::string o = "[";
    for (size_t i = 0; i < v.size(); i++) o += (i ? "," : "") + std::to_string(v[i]);
    return o + "]";
}

// ---- kernel log line -> structured event -----------------------------------
// The kernel only writes text such as "[12] F3 gets a crew". We read that text
// back into fields so the browser never has to parse or guess.
struct Event { long seq; int tick = 0, pid = -1, runway = -1; std::string type = "log", cat = "kernel", res, sched, text; };

static int numberAfter(const std::string& s, const std::string& key) {   // "...key123..." -> 123
    size_t p = s.find(key);
    if (p == std::string::npos) return -1;
    p += key.size();
    return p < s.size() && std::isdigit((unsigned char)s[p]) ? std::atoi(s.c_str() + p) : -1;
}
static Event parseEvent(long seq, const std::string& line) {
    Event e; e.seq = seq;
    size_t close = line.find("] ");
    if (line.size() > 1 && line[0] == '[' && close != std::string::npos) {
        e.tick = std::atoi(line.c_str() + 1);
        e.text = line.substr(close + 2);
    } else e.text = line;
    const std::string& t = e.text;
    auto has = [&](const char* k) { return t.find(k) != std::string::npos; };

    if (t.rfind("PREEMPT:", 0) == 0)       { e.type = "process_preempted"; e.cat = "scheduling"; e.pid = numberAfter(t, "F"); e.runway = numberAfter(t, "runway "); }
    else if (t.rfind("BANKER:", 0) == 0)   { e.type = "request_denied_unsafe"; e.cat = "resources"; e.pid = numberAfter(t, "F");
                                             size_t p = t.find("wait for a "); if (p != std::string::npos) e.res = t.substr(p + 11, t.find(' ', p + 11) - p - 11); }
    else if (t.rfind("RECOVERY:", 0) == 0) { e.type = "recovery_performed"; e.cat = "deadlock"; e.pid = numberAfter(t, "F"); }
    else if (t.rfind("AUTO:", 0) == 0)     { e.type = "auto_decision"; e.cat = "scheduling"; e.sched = "AUTO"; }
    else if (has(" picks F"))               { e.type = "scheduler_selected"; e.cat = "scheduling"; e.sched = t.substr(0, t.find(' '));
                                             e.pid = numberAfter(t, " picks F"); e.runway = numberAfter(t, "runway "); }
    else if (has("memory full"))            { e.type = "memory_full"; e.cat = "memory"; }
    else if (!t.empty() && t[0] == 'F' && std::isdigit((unsigned char)t[1])) {
        e.pid = std::atoi(t.c_str() + 1);
        if (has(" gets a "))                { e.type = "resource_granted"; e.cat = "resources"; e.res = t.substr(t.find(" gets a ") + 8); }
        else if (has(" admitted"))          { e.type = "process_created"; e.cat = "process"; }
        else if (t.size() > 5 && t.compare(t.size() - 5, 5, " DONE") == 0)   { e.type = "flight_completed"; e.cat = "process"; }
        else if (has(" DIVERTED"))          { e.type = "flight_diverted"; e.cat = "process"; }
        else if (has(" KILLED"))            { e.type = "flight_killed"; e.cat = "process"; }
    }
    return e;
}
static std::string eventJson(const Event& e) {
    return "{\"seq\":" + std::to_string(e.seq) + ",\"tick\":" + std::to_string(e.tick) + ",\"type\":" + q(e.type) +
           ",\"cat\":" + q(e.cat) + ",\"pid\":" + std::to_string(e.pid) + ",\"runway\":" + std::to_string(e.runway) +
           ",\"resource\":" + q(e.res) + ",\"scheduler\":" + q(e.sched) + ",\"text\":" + q(e.text) + "}";
}

static std::string stateJson(Shell& sh, long since) {
    Kernel& k = *sh.k;
    std::string o = "{";
    auto field = [&](const char* name, const std::string& v, bool last = false) {
        o += q(name) + ":" + v + (last ? "" : ",");
    };
    Stats st = statsOf(k);
    const IScheduler* sc = sh.scheduler();
    auto* pa = dynamic_cast<const PriorityAging*>(sc);
    auto* au = dynamic_cast<const AutoScheduler*>(sc);

    field("generation", std::to_string(sh.generation()));
    field("tick", std::to_string(k.now));
    field("finished", k.finished() ? "true" : "false");
    field("scheduler", q(sc->name()));
    field("banker", k.bankers ? "true" : "false");
    field("aging", pa ? (pa->aging ? "true" : "false") : "null");
    field("workload", "{\"mode\":" + q(modeName(sh.workloadMode())) + ",\"seed\":" + std::to_string(sh.workloadSeed()) + "}");
    field("stats", "{\"avgWait\":" + num(st.avg) + ",\"maxWait\":" + std::to_string(st.max) +
          ",\"emergWait\":" + num(st.emerg) + ",\"diverted\":" + std::to_string(st.diverted) +
          ",\"done\":" + std::to_string(st.done) + ",\"runwayUse\":" + std::to_string(st.util) +
          ",\"cost\":" + num(st.cost) + ",\"violations\":" + std::to_string(sh.k->violations) + "}");
    field("auto", "{\"active\":" + std::string(au ? "true" : "false") + ",\"algorithm\":" +
          q(au ? au->current : "") + ",\"reason\":" + q(au ? au->reason : "") + "}");

    std::string fl = "[";                              // every live flight
    for (auto& f : k.flights) if (!f.over()) {
        if (fl.size() > 1) fl += ",";
        fl += "{\"pid\":" + std::to_string(f.pid) + ",\"type\":" + q(f.arrival() ? "ARR" : "DEP") +
              ",\"cls\":" + q(NAME_CLS[(int)f.cls]) + ",\"state\":" + q(NAME_STATE[(int)f.state]) +
              ",\"wait\":" + std::to_string(f.wait) + ",\"gateWait\":" + std::to_string(f.gateWait) +
              ",\"fuel\":" + std::to_string(f.fuel) + ",\"remaining\":" + std::to_string(f.remaining) +
              ",\"runway\":" + std::to_string(f.runway) + ",\"serviceTime\":" + std::to_string(f.serviceTime) +
              ",\"recordKB\":" + std::to_string(f.recordKB) + ",\"waitingFor\":" + std::to_string(f.state == State::Waiting ? f.nextResource() : -1) +
              ",\"held\":" + vec(f.held) + ",\"need\":" + vec(f.need) + "}";
    }
    field("flights", fl + "]");
    field("runways", "[" + std::to_string(k.runway[0]) + "," + std::to_string(k.runway[1]) + "]");
    auto& lk = sh.k->locks();                          // whose thread holds each runway mutex right now
    field("locks", "[" + std::to_string(lk[0]) + "," + std::to_string(lk[1]) + "]");

    auto rs = sh.k->radarStatus();                     // the bounded buffer and its two semaphores
    std::string sl;
    for (auto& s : rs.slots) {
        if (!sl.empty()) sl += ",";
        if (!s.used) sl += "null";
        else if (!s.f) sl += "{\"end\":true}";
        else sl += "{\"type\":" + q(s.f->arrival() ? "ARR" : "DEP") + ",\"cls\":" + q(NAME_CLS[(int)s.f->cls]) +
                   ",\"arrive\":" + std::to_string(s.f->arrive) + "}";
    }
    field("radar", "{\"slots\":[" + sl + "],\"in\":" + std::to_string(rs.in) + ",\"out\":" + std::to_string(rs.out) +
          ",\"full\":" + std::to_string(rs.full) + ",\"empty\":" + std::to_string(rs.empty) +
          ",\"producerBlocked\":" + (rs.producerBlocked ? "true" : "false") + "}");
    field("resources", "{\"total\":" + vec(k.rm.total) + ",\"avail\":" + vec(k.rm.avail) +
          ",\"units\":[" + ints(k.rm.unit[0]) + "," + ints(k.rm.unit[1]) + "," + ints(k.rm.unit[2]) +
          "],\"names\":[\"gate\",\"crew\",\"truck\"]}");

    // Banker's verdict for the current allocation: could every flight still finish?
    bool safe = k.rm.unfinished(k.flights, [](const Flight& f) {
        Vec n; for (int i = 0; i < NRES; i++) n[i] = f.need[i] - f.held[i];
        return n; }).empty();
    field("banker_state", std::string("{\"safe\":") + (safe ? "true" : "false") + "}");

    Queue rq = k.readyQueue();                         // ready queue, cheapest predicted cost first
    std::vector<std::pair<float, int>> costs;
    for (auto* f : rq) costs.push_back({AIScheduler::cost(features(*f, rq, k.view())), f->pid});
    std::sort(costs.begin(), costs.end());
    std::string rj = "[";
    for (auto& [c, pid] : costs) rj += std::string(rj.size() > 1 ? "," : "") + "{\"pid\":" + std::to_string(pid) + ",\"aiCost\":" + num(c) + "}";
    field("ready", rj + "]");

    auto& m = k.mem;
    std::string bj = "[";
    for (auto& b : m.blocks) bj += std::string(bj.size() > 1 ? "," : "") + "{\"start\":" + std::to_string(b.start) +
                                   ",\"size\":" + std::to_string(b.size) + ",\"pid\":" + std::to_string(b.pid) + "}";
    field("memory", "{\"fit\":" + q(m.fit) + ",\"totalKB\":1024,\"freeKB\":" + std::to_string(m.freeKB()) +
          ",\"largest\":" + std::to_string(m.largest()) + ",\"fragmentation\":" + std::to_string(m.fragmentation()) +
          ",\"blocks\":" + bj + "]}");

    std::string mv = "{", pth = "{";
    for (auto a : {"FCFS", "SCAN", "C-SCAN", "LOOK"}) {
        std::string sep = mv.size() > 1 ? "," : "";
        mv += sep + q(a) + ":" + std::to_string(headMovement(a, 50, k.diskQueue));
        pth += sep + q(a) + ":" + ints(headPath(a, 50, k.diskQueue));
    }
    field("disk", "{\"head\":50,\"queue\":" + ints(k.diskQueue) + ",\"movement\":" + mv + "},\"paths\":" + pth + "}}");

    field("deadlocked", ints(k.rm.deadlocked(k.flights)));

    // Events newer than `since` (at most the 100 most recent), with their sequence numbers.
    long total = (long)k.logCount, first = total - (long)k.log.size();
    long from = std::max({since, first, total - 100});
    std::string ev = "[";
    for (long s = from; s < total; s++)
        ev += std::string(ev.size() > 1 ? "," : "") + eventJson(parseEvent(s + 1, k.log[s - first]));
    field("eventSeq", std::to_string(total));
    field("events", ev + "]", true);
    return o + "}";
}

int main(int argc, char** argv) {
    int port = argc > 1 ? std::atoi(argv[1]) : 8080;
    Shell sh;
    std::mutex lock;                                   // one Shell, one request at a time
    httplib::Server svr;

    svr.Post("/exec", [&](const httplib::Request& req, httplib::Response& res) {
        std::string cmd = req.body.substr(0, req.body.find('\n'));
        while (!cmd.empty() && (cmd.back() == '\r' || cmd.back() == ' ')) cmd.pop_back();
        std::lock_guard<std::mutex> g(lock);
        std::string out = cmd == "exit" ? "exit is disabled in the web version; close the server window\n"
                                        : sh.exec(cmd);
        res.set_header("Cache-Control", "no-store");
        res.set_content(out, "text/plain; charset=utf-8");
    });
    svr.Get("/state", [&](const httplib::Request& req, httplib::Response& res) {
        long since = req.has_param("since") ? std::atol(req.get_param_value("since").c_str()) : 0;
        std::lock_guard<std::mutex> g(lock);
        res.set_header("Cache-Control", "no-store");
        res.set_content(stateJson(sh, since), "application/json");
    });

    std::printf("AirportOS server on http://127.0.0.1:%d  (POST /exec, GET /state)\n", port);
    std::fflush(stdout);
    if (!svr.listen("127.0.0.1", port)) { std::fprintf(stderr, "cannot listen on port %d\n", port); return 1; }
}
