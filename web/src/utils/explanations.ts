// Plain-language OS explanations for the OS EXPLANATION tab. They are teaching text, not simulation data.
export interface Concept { name: string; short: string; more: string }

export const CONCEPTS: Record<string, Concept> = {
  process: {
    name: "Process creation",
    short: "When a flight enters the system, the OS creates a process for it. It gets a PID and a process control block (PCB) that records its state, fuel and resources.",
    more: "The PCB (flight.h) is everything the kernel knows about the flight: class, state, waiting time, fuel and the gates, crews and trucks it holds. States move READY → CLEARED → RUNNING → WAITING → SERVICE → DONE for an arrival.",
  },
  scheduling: {
    name: "CPU scheduling",
    short: "Two runways act as two CPUs. Whenever one is free, the scheduler picks which READY flight gets it next.",
    more: "FCFS serves the earliest arrival, SJF the shortest runway use, Round Robin alternates landings and take-offs, Priority ranks by class and adds aging so nobody waits forever. AI uses a small trained neural network to predict the cost of each choice. A flight on a runway cannot be time-sliced, so there is no time quantum here.",
  },
  resource: {
    name: "Resource allocation",
    short: "Gates, ground crews and fuel trucks are limited. The kernel grants one only if it is free (and, with the Banker's check on, only if the result is safe).",
    more: "Each resource type has a fixed count (4 gates, 3 crews, 2 trucks). A flight holds what it was granted until it finishes. A counting semaphore works the same way: acquire takes one unit, release gives it back, and a process waits when none is left.",
  },
  banker: {
    name: "Banker's algorithm",
    short: "Before granting a request, the Banker's algorithm checks that every flight could still finish. If not, the request waits.",
    more: "Each flight declares its maximum need up front. The kernel pretends to grant the request, then looks for an order in which all flights can finish. If one exists the state is safe; if not, the grant is refused. An unsafe state does not mean deadlock has happened yet, only that it could.",
  },
  deadlock: {
    name: "Deadlock",
    short: "Deadlock is a circular wait: arrivals hold a gate and wait for a crew, departures hold a crew and wait for a gate, and nobody can ever continue.",
    more: "The four conditions are mutual exclusion, hold and wait, no preemption and circular wait. Arrivals request gate → crew while departures request crew → gate, which creates the circle. Detection runs the Banker's loop using only each flight's current request; whoever cannot finish is deadlocked.",
  },
  recovery: {
    name: "Deadlock recovery",
    short: "To break a deadlock the kernel picks a victim, rolls it back and releases everything it holds so the others can finish.",
    more: "Here the victim is the newest flight in the cycle. It backs off for 12 ticks before trying again, which gives the other flights time to get the resources it released.",
  },
  preemption: {
    name: "Preemption",
    short: "An emergency may take a runway from a flight that is cleared but has not touched down. The preempted flight goes back to READY; it is not terminated.",
    more: "Preemption means taking a resource away and letting the victim try again later. A flight already rolling on the runway is inside its critical section and cannot be preempted.",
  },
  mutex: {
    name: "Mutex (runway lock)",
    short: "A mutex allows only one process into a protected section at a time. Each runway has one, so two flights can never be on it together.",
    more: "Every flight is a real thread. It locks its runway's mutex at touchdown and unlocks when it leaves. The kernel counts a violation if a lock is ever already taken; that counter must stay 0. The race demo shows what happens without the mutex.",
  },
  semaphore: {
    name: "Semaphore (radar buffer)",
    short: "A semaphore controls access to a limited number of slots. The radar thread and the kernel share an 8-slot buffer using two counting semaphores.",
    more: "Producer-consumer: the radar thread waits on 'empty' before adding a flight, and the kernel waits on 'full' before taking one. A full buffer makes the radar thread sleep until a slot is free. The live counts are in the Resources tab.",
  },
  auto: {
    name: "Auto scheduler",
    short: "Every 10 ticks the auto scheduler copies the system, simulates each algorithm 80 ticks ahead, and uses whichever predicts the lowest cost.",
    more: "The reason line shows the winner and each candidate's predicted cost. Emergency and starvation guardrails stay active whichever algorithm it picks.",
  },
  completion: {
    name: "Process termination",
    short: "When a flight is done, the kernel releases its resources and memory record. Releasing resources is part of terminating the process.",
    more: "DONE means success. It is different from DIVERTED (out of fuel while circling) and KILLED (terminated by the user).",
  },
  diverted: {
    name: "Diversion (starvation)",
    short: "An arrival that waits in the READY queue until its fuel reaches 0 is diverted. This is what starvation looks like here.",
    more: "Aging raises a waiting flight's priority so this is avoided. Diversion is not completion: the flight never used the runway.",
  },
  kill: {
    name: "Killing a process",
    short: "The kill command ends a process and releases what it holds. A flight on the runway cannot be killed because it is inside its critical section.",
    more: "KILLED is a user action, not a scheduling or deadlock decision.",
  },
  memory: {
    name: "Memory allocation",
    short: "Each flight record needs a block of memory. Best Fit takes the smallest hole that fits, Worst Fit the largest, Next Fit continues from the last allocation.",
    more: "Freed blocks merge with neighbouring holes. External fragmentation is free memory split into holes too small to use; the percentage shown is 100 − largest hole ÷ total free.",
  },
  disk: {
    name: "Disk scheduling",
    short: "Flight plans sit on disk cylinders. The algorithm decides the order the head visits them; less movement means faster service.",
    more: "FCFS follows arrival order. SCAN sweeps to the end then back. C-SCAN sweeps one way and jumps back. LOOK is like SCAN but turns around at the last request instead of the disk edge.",
  },
};

export const CONCEPT_CHIPS = ["process", "scheduling", "mutex", "semaphore", "banker", "deadlock", "memory", "disk"];
