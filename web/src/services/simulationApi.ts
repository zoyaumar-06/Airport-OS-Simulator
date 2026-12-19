import type { Snapshot } from "../types/simulation";

// Talks to the C++ server (Vite proxies /state and /exec to it, so no CORS code is needed).
async function request(url: string, init?: RequestInit, timeoutMs = 4000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

export async function getState(since: number): Promise<Snapshot> {
  return (await request(`/state?since=${since}`)).json();
}

/** Sends one shell command (the same text the terminal accepts) and returns its output. `compare 1000` needs several seconds. */
export async function exec(command: string): Promise<string> {
  return (await request("/exec", { method: "POST", body: command, headers: { "Content-Type": "text/plain" } }, 120_000)).text();
}
