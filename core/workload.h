#pragma once
#include "flight.h"
#include <random>
#include <string>
#include <vector>

// Traffic pattern: mixed = waves of rush and quiet (the guide's original), rush = dense all the time,
// quiet = sparse all the time.
enum class Mode { Mixed, Rush, Quiet };
inline const char* modeName(Mode m) { return m == Mode::Rush ? "rush" : m == Mode::Quiet ? "quiet" : "mixed"; }
inline bool parseMode(const std::string& s, Mode& m) {
    if (s == "rush") m = Mode::Rush; else if (s == "quiet") m = Mode::Quiet;
    else if (s == "mixed") m = Mode::Mixed; else return false;
    return true;
}

// Same seed and mode -> same flights, on every compiler (so no std:: distributions).
inline std::vector<Flight> makeWorkload(unsigned seed, Mode mode = Mode::Mixed, int n = 60) {
    std::mt19937 g(seed);
    auto rnd = [&](int lo, int hi) { return lo + (int)(g() % (hi - lo + 1)); };
    std::vector<Flight> w;
    int t = 0;
    for (int i = 0; i < n; i++) {
        bool rush = mode == Mode::Rush || (mode == Mode::Mixed && (i / 12) % 2 == 0);
        if (rush)                    t += rnd(0, 2);
        else if (mode == Mode::Quiet) t += rnd(4, 9);
        else                          t += rnd(2, 7);
        Flight f;
        f.arrive = t;
        f.type = rnd(0, 99) < 55 ? Type::Arrival : Type::Departure;
        int c = rnd(0, 99);
        f.cls = c < 5 && f.arrival() ? Cls::Emergency : c < 75 ? Cls::Scheduled : Cls::Cargo;
        f.fuel = f.emergency() ? rnd(8, 14) : rnd(12, 50);
        f.serviceTime = rnd(3, 6);
        f.need = {1, 1, rnd(0, 99) < 40 ? 1 : 0};
        f.recordKB = 8 * rnd(2, 12);
        f.cylinder = rnd(0, 199);
        w.push_back(f);
    }
    return w;
}

inline Flight flight(int at, Type t, Cls c, int fuel = 60) {
    Flight f; f.arrive = at; f.type = t; f.cls = c; f.fuel = fuel; f.cylinder = at * 37 % 200;
    return f;
}
