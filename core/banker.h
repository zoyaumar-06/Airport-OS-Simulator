#pragma once
#include "flight.h"
#include <algorithm>
#include <vector>

struct ResourceManager {
    Vec total{4, 3, 2}, avail{4, 3, 2};     // gates, crews, fuel trucks
    // Which flight has each numbered unit, e.g. unit[GATE][1] = PID at gate 2 (-1 = free).
    std::array<std::vector<int>, NRES> unit{std::vector<int>(4, -1), std::vector<int>(3, -1), std::vector<int>(2, -1)};
    void setTotal(Vec t) {
        total = avail = t;
        for (int r = 0; r < NRES; r++) unit[r].assign(t[r], -1);
    }

    static bool fits(const Vec& a, const Vec& b) {
        for (int r = 0; r < NRES; r++) if (a[r] > b[r]) return false;
        return true;
    }
    // Repeatedly "finish" any flight whose ask fits; return the ones left over.
    template <class Ask>
    std::vector<int> unfinished(const std::vector<Flight>& fs, Ask ask) const {
        Vec work = avail;
        std::vector<int> left;
        for (auto& f : fs) if (f.held != Vec{0, 0, 0}) left.push_back(f.pid);
        for (bool moved = true; moved;) {
            moved = false;
            for (size_t i = 0; i < left.size(); i++) {
                const Flight& f = fs[left[i]];
                if (!fits(ask(f), work)) continue;
                for (int r = 0; r < NRES; r++) work[r] += f.held[r];
                left.erase(left.begin() + i--);
                moved = true;
            }
        }
        return left;
    }
    // Banker's algorithm: pretend to grant, then check the state is safe.
    bool safeToGrant(std::vector<Flight>& fs, int pid, int r) {
        avail[r]--; fs[pid].held[r]++;
        bool safe = unfinished(fs, [](const Flight& f) {
            Vec n; for (int i = 0; i < NRES; i++) n[i] = f.need[i] - f.held[i];
            return n; }).empty();
        avail[r]++; fs[pid].held[r]--;
        return safe;
    }
    // Detection: same loop, but using only the request each flight is stuck on.
    std::vector<int> deadlocked(const std::vector<Flight>& fs) const {
        return unfinished(fs, [](const Flight& f) {
            Vec n{0, 0, 0};
            if (int r = f.nextResource(); r >= 0) n[r] = 1;
            return n; });
    }
    void grant(Flight& f, int r) {                 // hands out the lowest-numbered free unit
        avail[r]--; f.held[r]++;
        *std::find(unit[r].begin(), unit[r].end(), -1) = f.pid;
    }
    void releaseAll(Flight& f) {
        for (int r = 0; r < NRES; r++) { avail[r] += f.held[r]; f.held[r] = 0; }
        for (auto& u : unit) std::replace(u.begin(), u.end(), f.pid, -1);
    }
};
