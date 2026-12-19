#pragma once
#include <algorithm>
#include <cstdlib>
#include <string>
#include <vector>

struct Memory {                               // variable partitions, in KB
    struct Block { int start, size, pid; };   // pid -1 = free hole
    std::vector<Block> blocks{{0, 1024, -1}};
    std::string fit = "best";
    int next = 0;                             // address where Next Fit resumes

    bool alloc(int pid, int size) {
        int at = -1, n = blocks.size(), first = 0;
        if (fit == "next") while (first < n - 1 && blocks[first].start < next) first++;
        for (int k = 0; k < n; k++) {
            int i = (first + k) % n;
            if (blocks[i].pid != -1 || blocks[i].size < size) continue;
            if (at < 0 || (fit == "best"  && blocks[i].size < blocks[at].size)
                       || (fit == "worst" && blocks[i].size > blocks[at].size)) at = i;
            if (fit == "next") break;
        }
        if (at < 0) return false;
        Block hole = blocks[at];
        blocks[at] = {hole.start, size, pid};
        if (hole.size > size)
            blocks.insert(blocks.begin() + at + 1, {hole.start + size, hole.size - size, -1});
        next = hole.start + size;
        return true;
    }
    void release(int pid) {
        for (auto& b : blocks) if (b.pid == pid) b.pid = -1;
        for (size_t i = 0; i + 1 < blocks.size();)      // merge neighbouring holes
            if (blocks[i].pid == -1 && blocks[i + 1].pid == -1) {
                blocks[i].size += blocks[i + 1].size;
                blocks.erase(blocks.begin() + i + 1);
            } else i++;
    }
    int freeKB() const { int s = 0; for (auto& b : blocks) if (b.pid < 0) s += b.size; return s; }
    int largest() const {
        int s = 0;
        for (auto& b : blocks) if (b.pid < 0) s = std::max(s, b.size);
        return s;
    }
    int fragmentation() const { int f = freeKB(); return f ? 100 - 100 * largest() / f : 0; }
};

// Cylinders the head visits, in order, after leaving `head` (it starts by moving upwards).
inline std::vector<int> headPath(const std::string& alg, int head, std::vector<int> req, int last = 199) {
    std::vector<int> path;
    if (alg == "FCFS") path = req;
    else {
        std::sort(req.begin(), req.end());
        auto mid = std::lower_bound(req.begin(), req.end(), head);
        std::vector<int> low(req.begin(), mid), up(mid, req.end());
        path = up;
        if (alg == "SCAN" || alg == "C-SCAN") path.push_back(last);
        if (alg == "C-SCAN") path.push_back(0);
        if (alg != "C-SCAN") std::reverse(low.begin(), low.end());
        path.insert(path.end(), low.begin(), low.end());
    }
    return path;
}
// Total head movement to serve the requests.
inline int headMovement(const std::string& alg, int head, std::vector<int> req, int last = 199) {
    std::vector<int> path = headPath(alg, head, std::move(req), last);
    int total = 0;
    for (int c : path) { total += std::abs(c - head); head = c; }
    return total;
}
