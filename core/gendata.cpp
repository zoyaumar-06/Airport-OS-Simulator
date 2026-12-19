// Writes data.csv: for each runway decision, what would picking each flight have cost?
#include "kernel.h"
#include "workload.h"
#include <cstdio>

int main() {
    PriorityAging priority; FCFS fcfs; AIScheduler ai;
    IScheduler* drivers[] = {&priority, &fcfs, &ai};    // visit varied states
    FILE* out = std::fopen("data.csv", "w");
    for (int run = 0; run < 3000; run++) {
        Kernel k; k.workload = makeWorkload(run); k.logging = false;
        k.sched = drivers[run % 3];
        while (!k.finished()) {
            bool freeRunway = k.runway[0] < 0 || k.runway[1] < 0;
            Queue q = k.readyQueue(); View v = k.view();
            bool emergency = false;
            for (auto* f : q) emergency |= f->emergency();
            if (freeRunway && !emergency && q.size() >= 2) {
                std::vector<double> c; double mean = 0;
                for (auto* f : q) {
                    Kernel copy = k;                    // snapshot the whole OS
                    copy.sched = &priority; copy.forced = f->pid;
                    for (int t = 0; t < 80; t++) copy.tick();
                    c.push_back(copy.cost()); mean += c.back() / q.size();
                }
                for (size_t i = 0; i < q.size(); i++) {
                    for (float x : features(*q[i], q, v)) std::fprintf(out, "%g,", x);
                    std::fprintf(out, "%g\n", c[i] - mean);   // below 0 = good choice
                }
            }
            k.tick();
        }
    }
    std::fclose(out);
}
