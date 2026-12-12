import { cn } from "@/lib/utils";
import { formatRemaining, getUrgency, timeUsed, URGENCY_LABEL, type Urgency } from "@/lib/deadline";
import { statusLabel } from "@/lib/enquiries";

const tone: Record<Urgency, { text: string; bg: string; bar: string }> = {
  overdue: { text: "text-overdue", bg: "bg-overdue-soft", bar: "bg-overdue" },
  urgent: { text: "text-urgent", bg: "bg-urgent-soft", bar: "bg-urgent" },
  soon: { text: "text-soon", bg: "bg-soon-soft", bar: "bg-soon" },
  ok: { text: "text-ok", bg: "bg-ok-soft", bar: "bg-ok" },
  closed: { text: "text-closed", bg: "bg-closed-soft", bar: "bg-closed" },
};

const statusTone: Record<string, string> = {
  new: "border-signal/30 bg-signal/10 text-signal",
  in_progress: "border-urgent/30 bg-urgent-soft text-urgent",
  quoted: "border-soon/30 bg-soon-soft text-soon",
  on_hold: "border-closed/30 bg-closed-soft text-closed",
  won: "border-ok/30 bg-ok-soft text-ok",
  lost: "border-overdue/30 bg-overdue-soft text-overdue",
  rejected: "border-overdue/30 bg-overdue-soft text-overdue",
};

export function urgencyTone(u: Urgency) {
  return tone[u];
}

export function Countdown({
  deadline,
  receivedOn,
  status,
  now,
  size = "sm",
}: {
  deadline: string;
  receivedOn: string;
  status: string;
  now: number;
  size?: "sm" | "lg";
}) {
  const u = getUrgency(deadline, status, now);
  const t = tone[u];
  const used = timeUsed(receivedOn, deadline, now);

  if (u === "closed" || status === "quoted") {
    return <span className={cn("tabular text-xs", t.text)}>{statusLabel(status)}</span>;
  }

  return (
    <div className={cn("flex flex-col gap-1.5", size === "lg" ? "w-full" : "w-36")}>
      <div className="flex items-center gap-1.5">
        {(u === "overdue" || u === "urgent") && (
          <span className={cn("size-1.5 rounded-full pulse-dot", t.bar)} />
        )}
        <span className={cn("tabular font-medium", t.text, size === "lg" ? "text-2xl" : "text-sm")}>
          {formatRemaining(deadline, now)}
        </span>
      </div>
      <div className={cn("h-1 w-full overflow-hidden rounded-full", t.bg)}>
        <div
          className={cn("h-full rounded-full transition-all", t.bar)}
          style={{ width: `${used * 100}%` }}
        />
      </div>
    </div>
  );
}

export function UrgencyTag({ urgency }: { urgency: Urgency }) {
  const t = tone[urgency];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-medium",
        t.bg,
        t.text,
      )}
    >
      {URGENCY_LABEL[urgency]}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium",
        statusTone[status] ?? "border-border bg-secondary text-secondary-foreground",
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
