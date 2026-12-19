// Local HTTP server around the same Shell the terminal uses.
//   POST /exec  body = one shell command  -> its text output
//   GET  /state                           -> JSON snapshot of the whole system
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

static std::string stateJson(Shell& sh) {
    Kernel& k = *sh.k;
    std::string o = "{";
    auto field = [&](const char* name, const std::string& v, bool last = false) {
        o += q(name) + ":" + v + (last ? "" : ",");
    };
    Stats st = statsOf(k);
    const IScheduler* sc = sh.scheduler();
    auto* pa = dynamic_cast<const PriorityAging*>(sc);
    auto* au = dynamic_cast<const AutoScheduler*>(sc);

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
              ",\"wait\":" + std::to_string(f.wait) + ",\"fuel\":" + std::to_string(f.fuel) +
              ",\"remaining\":" + std::to_string(f.remaining) + ",\"runway\":" + std::to_string(f.runway) +
              ",\"held\":" + vec(f.held) + ",\"need\":" + vec(f.need) + "}";
    }
    field("flights", fl + "]");
    field("runways", "[" + std::to_string(k.runway[0]) + "," + std::to_string(k.runway[1]) + "]");
    field("resources", "{\"total\":" + vec(k.rm.total) + ",\"avail\":" + vec(k.rm.avail) +
          ",\"names\":[\"gate\",\"crew\",\"truck\"]}");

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

    std::string dq = "[";
    for (int c : k.diskQueue) dq += std::string(dq.size() > 1 ? "," : "") + std::to_string(c);
    std::string mv = "{";
    for (auto a : {"FCFS", "SCAN", "C-SCAN", "LOOK"})
        mv += std::string(mv.size() > 1 ? "," : "") + q(a) + ":" + std::to_string(headMovement(a, 50, k.diskQueue));
    field("disk", "{\"head\":50,\"queue\":" + dq + "],\"movement\":" + mv + "}}");

    std::string dl = "[";
    for (int p : k.rm.deadlocked(k.flights)) dl += std::string(dl.size() > 1 ? "," : "") + std::to_string(p);
    field("deadlocked", dl + "]");

    std::string lg = "[";                              // last ~50 log lines
    size_t from = k.log.size() > 50 ? k.log.size() - 50 : 0;
    for (size_t i = from; i < k.log.size(); i++) lg += std::string(lg.size() > 1 ? "," : "") + q(k.log[i]);
    field("log", lg + "]", true);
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
    svr.Get("/state", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> g(lock);
        res.set_header("Cache-Control", "no-store");
        res.set_content(stateJson(sh), "application/json");
    });

    std::printf("AirportOS server on http://127.0.0.1:%d  (POST /exec, GET /state)\n", port);
    std::fflush(stdout);
    if (!svr.listen("127.0.0.1", port)) { std::fprintf(stderr, "cannot listen on port %d\n", port); return 1; }
}
