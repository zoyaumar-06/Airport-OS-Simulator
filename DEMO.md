# AirportOS: demo script for the viva

Type the commands in the terminal (`core\airport.exe`) or in the shell box of the React GUI.
Settings carry over between demos, so run `banker on`, `sched priority` and `aging on` between them.

| Show | Commands | What appears |
|---|---|---|
| Mutual exclusion | `race` | About 2,000 runway collisions without the mutex, 0 with it (varies per run) |
| Preemption | `scenario preempt`, `run 8` | At tick 1, F0 loses runway 1 to emergency F2 |
| Deadlock | `banker off`, `scenario deadlock`, `run 30`, `detect` | Four flights stuck. `recover` frees them. With `banker on` it never happens |
| Priority vs no priority | `compare 1000` | FCFS ignores urgency (emergency wait 3.5), priority serves emergencies first (0.3) |
| Starvation | `sched priority`, `aging off`, `scenario starvation`, `run 500`, `stats` | The cargo flight waits 155 ticks. With `aging on` and the scenario reloaded: 40 ticks |
| Memory | `mem worst`, `reset 1`, `run 60`, `mem` | 31% external fragmentation. `mem best` on the same flights gives 20% |
| Disk | `reset 1`, `run 60`, `disk` | FCFS 444, SCAN 340, C-SCAN 383, LOOK 240 cylinders |
| AI scheduler | `compare 1000` | Results table below |
| **Auto scheduler** | `reset 7 rush`, `sched auto`, `run 40` | The log shows `AUTO: keeping/switched to ... (reason; cost ...)` every 10 ticks |
| **Workload modes** | `workload rush`, `workload quiet`, `workload mixed`, `compare 1000 rush` | Dense, sparse or wave traffic. Same seed gives the same flights |

In the web page, the **Demos** tab runs the deadlock, starvation, aging, preemption and mutex demos with one click.
**Present** shows one important event at a time with an explanation. "Hold this explanation" freezes the card, not the simulation.
Click a plane to inspect its process. Space plays or pauses.

## Results (measured with `compare 1000`, workloads never used in training)

mixed traffic:

| Scheduler | Avg wait | Longest wait | Emergency wait | Diverted/run | Cost |
|---|---|---|---|---|---|
| FCFS | 3.67 | 14.9 | 3.50 | 0.73 | 749 |
| SJF | 3.53 | 16.2 | 3.50 | 0.90 | 762 |
| Round Robin | 3.70 | 15.3 | 3.33 | 0.76 | 757 |
| Priority + aging | 3.97 | 21.8 | 0.31 | 0.00 | 492 |
| AI | 3.81 | 23.3 | 0.32 | 0.00 | 460 |
| Auto | 3.79 | 23.2 | 0.30 | 0.00 | 457 |

rush traffic (`compare 1000 rush`): auto cost 1492, AI 1675, priority 1714, FCFS 3414.
quiet traffic: every scheduler ties (68), because flights never compete for a runway.

Say openly: SJF has the shortest average wait but diverts almost a flight per run, and the AI and auto
schedulers make their unluckiest flight wait longest.

## Running the project

Easiest: double-click `start.bat`. It builds what is missing, starts both parts and opens the browser.
To stop, close the two windows it opened. By hand:

```
cd core
.\build.ps1                 # builds airport.exe (terminal) and server.exe (web)
.\server.exe                # starts the C++ server on http://127.0.0.1:8080
cd ..\web
npm run dev                 # React GUI on http://localhost:5173 (proxies /exec and /state)
```
