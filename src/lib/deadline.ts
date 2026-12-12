export type Urgency = "overdue" | "urgent" | "soon" | "ok" | "closed";

export const CLOSED_STATUSES = ["won", "lost", "rejected"] as const;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Urgency bands: overdue (past), urgent (< 48h), soon (< 7 days), ok, closed (won/lost). */
export function getUrgency(
  deadline: string | Date,
  status: string,
  now: number = Date.now(),
): Urgency {
  if ((CLOSED_STATUSES as readonly string[]).includes(status)) return "closed";
  const diff = new Date(deadline).getTime() - now;
  if (diff < 0) return "overdue";
  if (diff < 2 * DAY) return "urgent";
  if (diff < 7 * DAY) return "soon";
  return "ok";
}

/** Human countdown, e.g. "3d 4h", "5h 12m", "18m". Negative values describe how late it is. */
export function formatRemaining(deadline: string | Date, now: number = Date.now()): string {
  const diff = new Date(deadline).getTime() - now;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / DAY);
  const hours = Math.floor((abs % DAY) / HOUR);
  const minutes = Math.floor((abs % HOUR) / (60 * 1000));

  let text: string;
  if (days > 0) text = `${days}d ${hours}h`;
  else if (hours > 0) text = `${hours}h ${minutes}m`;
  else text = `${minutes}m`;

  return diff < 0 ? `${text} late` : `${text} left`;
}

/** Fraction (0–1) of time used between received date and deadline. */
export function timeUsed(receivedOn: string, deadline: string, now: number = Date.now()): number {
  const start = new Date(receivedOn).getTime();
  const end = new Date(deadline).getTime();
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

export const URGENCY_LABEL: Record<Urgency, string> = {
  overdue: "Overdue",
  urgent: "Due in 48h",
  soon: "This week",
  ok: "On track",
  closed: "Closed",
};
