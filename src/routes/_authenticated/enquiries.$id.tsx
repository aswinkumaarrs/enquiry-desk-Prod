import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  FolderOpen,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  User,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { deleteEnquiry, sendEnquiryReminder, updateEnquiryStatus } from "@/lib/server-functions";
import { enquiryQuery, STATUSES, type EnquiryStatus } from "@/lib/enquiries";
import { getUrgency } from "@/lib/deadline";
import { openDocumentFolder } from "@/lib/documents";
import { useNow } from "@/hooks/use-now";
import { Countdown, UrgencyTag } from "@/components/enquiry/countdown";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/components/enquiry/app-shell";

export const Route = createFileRoute("/_authenticated/enquiries/$id")({
  head: () => ({
    meta: [
      { title: "Enquiry details — Enquiry Desk" },
      {
        name: "description",
        content: "Client details, project scope, deadline and documents for this enquiry.",
      },
      { property: "og:title", content: "Enquiry details — Enquiry Desk" },
      {
        property: "og:description",
        content: "Client details, project scope, deadline and documents for this enquiry.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(enquiryQuery(params.id));
    if (!data) throw notFound();
  },
  notFoundComponent: () => (
    <div className="py-20 text-center">
      <p className="text-sm font-medium">This enquiry no longer exists.</p>
      <Link to="/dashboard" className="mt-3 inline-block text-sm underline underline-offset-4">
        Back to dashboard
      </Link>
    </div>
  ),
  component: EnquiryDetail,
});

function EnquiryDetail() {
  const { id } = Route.useParams();
  const { isAdmin } = usePermissions();
  const { data } = useSuspenseQuery(enquiryQuery(id));
  const now = useNow(15_000);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [sendingReminder, setSendingReminder] = useState(false);
  if (!data) return null;
  const e = data;
  const urgency = getUrgency(e.deadline, e.status, now);

  async function updateStatus(status: EnquiryStatus) {
    try {
      await updateEnquiryStatus({ data: { id, status } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update status");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["enquiries"] });
    toast.success(`Status set to ${STATUSES.find((s) => s.value === status)?.label}`);
  }

  async function remove() {
    if (!confirm(`Delete ${e.reference}? This can't be undone.`)) return;
    try {
      await deleteEnquiry({ data: id });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete enquiry");
      return;
    }
    qc.removeQueries({ queryKey: ["enquiries", id] });
    await qc.invalidateQueries({ queryKey: ["enquiries"] });
    toast.success("Enquiry deleted");
    void navigate({ to: "/dashboard" });
  }

  async function emailDeadlineReminder() {
    setSendingReminder(true);
    try {
      await sendEnquiryReminder({ data: id });
      toast.success("Deadline reminder sent to ask@ariesoman.com.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send deadline reminder");
    } finally {
      setSendingReminder(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Dashboard
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="tabular text-xs text-muted-foreground">{e.reference}</span>
              <UrgencyTag urgency={urgency} />
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{e.project_title}</h1>
            <p className="text-sm text-muted-foreground">{e.client_company}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild={isAdmin} disabled={!isAdmin}>
              {isAdmin ? (
                <Link to="/enquiries/edit/$id" params={{ id }}>
                <Pencil /> Edit
                </Link>
              ) : (
                <span><Pencil /> Edit</span>
              )}
            </Button>
            <Button variant="ghost" size="sm" onClick={remove} disabled={!isAdmin} aria-label="Delete enquiry">
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Panel title="Client details">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Item icon={<User />} label="Contact person" value={e.contact_name} />
              <Item
                icon={<Mail />}
                label="Email"
                value={e.contact_email}
                href={
                  e.contact_email
                    ? `mailto:${e.contact_email}?subject=${encodeURIComponent(`${e.reference} — ${e.project_title}`)}`
                    : undefined
                }
              />
              <Item
                icon={<Phone />}
                label="Phone"
                value={e.contact_phone}
                href={e.contact_phone ? `tel:${e.contact_phone}` : undefined}
              />
              <Item icon={<MapPin />} label="Location" value={e.client_location} />
            </dl>
          </Panel>

          <Panel title="Project scope">
            {e.project_scope ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{e.project_scope}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No scope written yet.</p>
            )}
          </Panel>

          {e.notes && (
            <Panel title="Internal notes">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{e.notes}</p>
            </Panel>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <div className="sheet p-5">
            <p className="eyebrow">Time remaining</p>
            <div className="mt-3">
              <Countdown
                deadline={e.deadline}
                receivedOn={e.received_on}
                status={e.status}
                now={now}
                size="lg"
              />
            </div>
            <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
              <Row label="Received" value={format(new Date(e.received_on), "dd MMM yyyy")} />
              <Row label="Deadline" value={format(new Date(e.deadline), "dd MMM yyyy, HH:mm")} />
            </dl>
            <Button
              variant="outline"
              className="mt-4 w-full"
              disabled={sendingReminder || !isAdmin}
              onClick={emailDeadlineReminder}
            >
              <Mail />
              {sendingReminder ? "Sending reminder..." : "Email deadline reminder"}
            </Button>
          </div>

          <div className="sheet p-5">
            <p className="eyebrow">Status</p>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {STATUSES.map((s) => (
                <button
                  key={s.value}
                  disabled={!isAdmin}
                  onClick={() => s.value !== e.status && updateStatus(s.value)}
                  className={
                    s.value === e.status
                      ? "rounded-md border border-primary bg-primary px-2 py-1.5 text-xs font-medium text-primary-foreground"
                      : "rounded-md border border-border bg-card px-2 py-1.5 text-xs text-muted-foreground hover:border-rule hover:text-foreground"
                  }
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet p-5">
            <p className="eyebrow">Documents</p>
            {e.document_path ? (
              <>
                <p className="tabular mt-3 break-all rounded-sm bg-muted px-2 py-1.5 text-xs">
                  {e.document_path}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="signal"
                    className="flex-1"
                    onClick={() => openDocumentFolder(e.document_path)}
                  >
                    <FolderOpen /> Open document folder
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Copy path"
                    onClick={async () => {
                      await navigator.clipboard.writeText(e.document_path ?? "");
                      toast.success("Path copied");
                    }}
                  >
                    <Copy />
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-3 text-sm text-muted-foreground">
                No folder saved.{" "}
                <Link
                  to="/enquiries/edit/$id"
                  params={{ id }}
                  className="text-foreground underline underline-offset-4"
                >
                  Add one
                </Link>
              </div>
            )}
          </div>

          <p className="px-1 text-xs text-muted-foreground">
            Logged by {e.created_by_email ?? "a teammate"} · updated{" "}
            {formatDistanceToNow(new Date(e.updated_at), { addSuffix: true })}
          </p>
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sheet p-5">
      <h2 className="mb-4 border-b border-border pb-3 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Item({
  icon,
  label,
  value,
  href,
}: {
  icon: ReactNode;
  label: string;
  value: string | null;
  href?: string | undefined;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="truncate text-sm">
          {value ? (
            href ? (
              <a href={href} className="underline-offset-4 hover:underline">
                {value}
              </a>
            ) : (
              value
            )
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </dd>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular text-xs">{value}</dd>
    </div>
  );
}
