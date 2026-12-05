// Offline-tolerant entry queue. Spec §8.2: queue entry + retry when network drops.
// Stored in localStorage (works without a service worker); flushed on 'online'.
export interface QueuedEntry {
  id: string;
  fields: Record<string, string>;
  queuedAt: number;
}

const KEY = "fp_offline_queue";

// Entries hold raw phone numbers, so never keep them indefinitely on a shared
// device. Anything older than this is dropped on read.
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export function readQueue(): QueuedEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "[]") as QueuedEntry[];
    const fresh = all.filter((i) => typeof i?.queuedAt === "number" && Date.now() - i.queuedAt < MAX_AGE_MS);
    if (fresh.length !== all.length) writeQueue(fresh);
    return fresh;
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(q));
  } catch {
    /* ignore */
  }
}

export function enqueue(fields: Record<string, string>): QueuedEntry {
  const item: QueuedEntry = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, fields, queuedAt: Date.now() };
  writeQueue([...readQueue(), item]);
  return item;
}

export function removeQueued(id: string): void {
  writeQueue(readQueue().filter((i) => i.id !== id));
}

export function queueLength(): number {
  return readQueue().length;
}

export function clearQueue(): void {
  writeQueue([]);
}
