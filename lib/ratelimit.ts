const hits = new Map<string, number[]>();
let dayStart = Date.now();
let dayCount = 0;

const PER_MINUTE = 8; // per visitor
const PER_DAY = 500; // whole site

export function allow(ip: string): { ok: boolean; reason?: string } {
  const now = Date.now();

  if (now - dayStart > 24 * 60 * 60 * 1000) {
    dayStart = now;
    dayCount = 0;
  }
  if (dayCount >= PER_DAY) {
    return { ok: false, reason: "Daily demo limit reached. Please try again tomorrow." };
  }

  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE) {
    return { ok: false, reason: "Too many questions. Please wait a minute." };
  }

  recent.push(now);
  hits.set(ip, recent);
  dayCount++;
  return { ok: true };
}