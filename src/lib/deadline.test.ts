import { describe, expect, it } from "vitest";
import { formatRemaining, getUrgency } from "./deadline";

const now = new Date("2026-11-04T10:00:00Z").getTime();
const at = (hours: number) => new Date(now + hours * 3600_000).toISOString();

describe("deadline countdown", () => {
  it("marks a passed deadline as overdue", () => {
    expect(getUrgency(at(-1), "in_progress", now)).toBe("overdue");
  });

  it("marks under 48 hours as urgent", () => {
    expect(getUrgency(at(47), "new", now)).toBe("urgent");
  });

  it("marks under 7 days as due this week", () => {
    expect(getUrgency(at(24 * 6), "new", now)).toBe("soon");
  });

  it("treats won, lost, or rejected enquiries as closed regardless of deadline", () => {
    expect(getUrgency(at(-100), "won", now)).toBe("closed");
    expect(getUrgency(at(-100), "lost", now)).toBe("closed");
    expect(getUrgency(at(-100), "rejected", now)).toBe("closed");
  });

  it("counts down remaining time", () => {
    expect(formatRemaining(at(76), now)).toBe("3d 4h left");
    expect(formatRemaining(at(-2.5), now)).toBe("2h 30m late");
  });
});
