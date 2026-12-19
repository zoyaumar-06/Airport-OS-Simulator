#include "shell.h"
#include <iostream>

int main() {
    Shell sh;
    std::cout << "AirportOS - type help\n";
    for (std::string line; !sh.quit && std::cout << "airport> " && std::getline(std::cin, line);)
        std::cout << sh.exec(line);
}
