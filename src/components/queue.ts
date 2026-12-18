// Offline booth queue: submissions that couldn't reach the server are kept on this device and re-sent later.
const KEY = "aiesec_lead_queue_v1";
export type QueuedLead = Record<string, unknown> & { clientId: string };

export function readQueue(): QueuedLead[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}
function writeQueue(q: QueuedLead[]) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ }
}
export function enqueue(item: QueuedLead) {
  const q = readQueue();
  if (!q.some((x) => x.clientId === item.clientId)) q.push(item);
  writeQueue(q);
}
export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

/** Tries to send everything in the queue. Returns how many are still waiting. */
export async function flushQueue(): Promise<number> {
  const q = readQueue();
  const left: QueuedLead[] = [];
  for (const item of q) {
    try {
      const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
      // 2xx = stored. 4xx (invalid / duplicate) can never succeed on retry, so drop them. 429/5xx: keep and retry later.
      if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429)) continue;
      left.push(item);
    } catch {
      left.push(item);
    }
  }
  writeQueue(left);
  return left.length;
}
