// Step 2 smoke test: cpp-httplib answers GET /state with {"ok":true}.
#include "third_party/httplib.h"
#include <cstdio>

int main() {
    httplib::Server svr;
    svr.Get("/state", [](const httplib::Request&, httplib::Response& res) {
        res.set_content("{\"ok\":true}", "application/json");
    });
    std::puts("listening on http://127.0.0.1:8080");
    svr.listen("127.0.0.1", 8080);
}
