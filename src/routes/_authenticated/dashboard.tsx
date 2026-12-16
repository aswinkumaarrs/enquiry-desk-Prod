import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { FolderOpen, Search } from "lucide-react";
import { enquiriesQuery, STATUSES, type EnquiryStatus } from "@/lib/enquiries";
import { getUrgency, type Urgency } from "@/lib/deadline";
import { openDocumentFolder } from "@/lib/documents";
import { useNow } from "@/hooks/use-now";
import { Countdown, StatusPill, urgencyTone } from "@/components/enquiry/countdown";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/components/enquiry/app-shell";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Enquiry Desk" },
      { name: "description", content: "Open enquiries sorted by deadline with live countdowns." },
      { property: "og:title", content: "Dashboard — Enquiry Desk" },
      {
        property: "og:description",
        content: "Open enquiries sorted by deadline with live countdowns.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(enquiriesQuery),
  component: Dashboard,
});

type Filter = "open" | Urgency | "all";

const rowStatusTone: Partial<Record<EnquiryStatus, string>> = {
  new: "bg-signal/10",
  quoted: "bg-soon-soft",
  on_hold: "bg-closed-soft",
  rejected: "bg-overdue-soft/40",
};

function Dashboard() {
  const { data: enquiries } = useSuspenseQuery(enquiriesQuery);
  const { isAdmin } = usePermissions();
  const now = useNow();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>("open");
  const [status, setStatus] = useState<string>("");
  const [q, setQ] = useState("");

  const withUrgency = useMemo(
    () => enquiries.map((e) => ({ ...e, urgency: getUrgency(e.deadline, e.status, now) })),
    [enquiries, now],
  );

  const counts = useMemo(() => {
    const c = { overdue: 0, urgent: 0, soon: 0, ok: 0, closed: 0 } as Record<Urgency, number>;
    withUrgency.forEach((e) => c[e.urgency]++);
    return c;
  }, [withUrgency]);
  const openCount = withUrgency.length - counts.closed;

  const rows = withUrgency
    .filter((e) => {
      if (filter === "open" && e.urgency === "closed") return false;
      if (filter !== "open" && filter !== "all" && e.urgency !== filter) return false;
      if (status && e.status !== status) return false;
      if (q) {
        const hay =
          `${e.reference} ${e.client_company} ${e.project_title} ${e.contact_name ?? ""}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    })
    .sort((a, b) =>
      b.reference.localeCompare(a.reference, undefined, { numeric: true, sensitivity: "base" }),
    );

  const tiles: { key: Filter; label: string; value: number; tone?: Urgency }[] = [
    { key: "open", label: "Open", value: openCount },
    { key: "overdue", label: "Overdue", value: counts.overdue, tone: "overdue" },
    { key: "urgent", label: "Due in 48h", value: counts.urgent, tone: "urgent" },
    { key: "soon", label: "This week", value: counts.soon, tone: "soon" },
    { key: "ok", label: "On track", value: counts.ok, tone: "ok" },
    { key: "closed", label: "Closed", value: counts.closed, tone: "closed" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{format(now, "EEEE, d MMMM yyyy")}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Enquiry register</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild={isAdmin} disabled={!isAdmin} size="sm" variant="outline">
            {isAdmin ? <Link to="/contractors">New sub contractor</Link> : <span>New sub contractor</span>}
          </Button>
          {counts.overdue > 0 && (
            <button
              onClick={() => setFilter("overdue")}
              className="flex items-center gap-2 rounded-md bg-overdue-soft px-3 py-1.5 text-sm text-overdue"
            >
              <span className="size-1.5 rounded-full bg-overdue pulse-dot" />
              {counts.overdue} past deadline
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-6">
        {tiles.map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              className={cn(
                "relative bg-card px-4 py-4 text-left transition-colors hover:bg-accent",
                active && "bg-accent",
              )}
            >
              {active && <span className="absolute inset-x-0 top-0 h-0.5 bg-signal" />}
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {t.tone && (
                  <span className={cn("size-1.5 rounded-full", urgencyTone(t.tone).bar)} />
                )}
                {t.label}
              </span>
              <span className="tabular mt-2 block text-2xl font-medium">{t.value}</span>
            </button>
          );
        })}
      </div>

      <div className="sheet overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          <div className="relative flex-1 min-w-56">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="field pl-8"
              placeholder="Search reference, client or project"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className="field w-auto"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setFilter("all")}
            className={cn(
              "text-xs text-muted-foreground hover:text-foreground",
              filter === "all" && "text-foreground underline underline-offset-4",
            )}
          >
            Show all
          </button>
        </div>

        {rows.length === 0 ? (
          <EmptyState hasAny={enquiries.length > 0} isAdmin={isAdmin} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  {[
                    "Ref",
                    "Client / project",
                    "Received",
                    "Deadline",
                    "Time left",
                    "Status",
                    "",
                  ].map((h) => (
                    <th key={h} className="eyebrow px-4 py-2.5 font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => navigate({ to: "/enquiries/$id", params: { id: e.id } })}
                    className={cn(
                      "cursor-pointer border-b border-border last:border-0 hover:bg-accent/60",
                      rowStatusTone[e.status],
                    )}
                  >
                    <td className="tabular whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {e.reference}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{e.client_company}</div>
                      <div className="max-w-sm truncate text-xs text-muted-foreground">
                        {e.project_title}
                      </div>
                    </td>
                    <td className="tabular whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {format(new Date(e.received_on), "dd MMM")}
                    </td>
                    <td className="tabular whitespace-nowrap px-4 py-3 text-xs">
                      {format(new Date(e.deadline), "dd MMM, HH:mm")}
                    </td>
                    <td className="px-4 py-3">
                      <Countdown
                        deadline={e.deadline}
                        receivedOn={e.received_on}
                        status={e.status}
                        now={now}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={e.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!e.document_path}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          openDocumentFolder(e.document_path);
                        }}
                        title={e.document_path ?? "No folder saved"}
                      >
                        <FolderOpen /> Docs
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ hasAny, isAdmin }: { hasAny: boolean; isAdmin: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="text-sm font-medium">
        {hasAny ? "Nothing matches this view" : "No enquiries logged yet"}
      </p>
      <p className="max-w-xs text-sm text-muted-foreground">
        {hasAny
          ? "Try another filter or clear the search."
          : "When an enquiry lands in Outlook, add it here to start the deadline clock."}
      </p>
      {!hasAny && (
        <Button
          asChild={isAdmin}
          variant="signal"
          size="sm"
          className="mt-2"
          disabled={!isAdmin}
        >
          {isAdmin ? (
            <Link to="/enquiries/new">Add the first enquiry</Link>
          ) : (
            <span>Add the first enquiry</span>
          )}
        </Button>
      )}
    </div>
  );
}
