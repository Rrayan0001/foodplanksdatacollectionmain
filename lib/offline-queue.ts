// Offline-tolerant entry queue. Spec §8.2: queue entry + retry when network drops.
// Stored in localStorage (works without a service worker); flushed on 'online'.
export interface QueuedEntry {
  id: string;
  fields: Record<string, string>;
  queuedAt: number;
}

const KEY = "fp_offline_queue";

export function readQueue(): QueuedEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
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
