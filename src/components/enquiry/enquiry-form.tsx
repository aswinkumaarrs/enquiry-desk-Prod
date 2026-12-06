import { useState, type FormEvent, type ReactNode } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { STATUSES, suggestReference, type Enquiry, type EnquiryStatus } from "@/lib/enquiries";

export type EnquiryFormValues = {
  reference: string;
  received_on: string;
  deadline: string; // ISO
  status: EnquiryStatus;
  client_company: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  client_location: string;
  project_title: string;
  project_scope: string;
  notes: string;
  document_path: string;
};

function toLocalInput(iso: string) {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

export function EnquiryForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Enquiry;
  submitLabel: string;
  onSubmit: (values: EnquiryFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(() => ({
    reference: initial?.reference ?? suggestReference(),
    received_on: initial?.received_on ?? format(new Date(), "yyyy-MM-dd"),
    deadline: initial ? toLocalInput(initial.deadline) : "",
    status: (initial?.status ?? "new") as EnquiryStatus,
    client_company: initial?.client_company ?? "",
    contact_name: initial?.contact_name ?? "",
    contact_email: initial?.contact_email ?? "",
    contact_phone: initial?.contact_phone ?? "",
    client_location: initial?.client_location ?? "",
    project_title: initial?.project_title ?? "",
    project_scope: initial?.project_scope ?? "",
    notes: initial?.notes ?? "",
    document_path: initial?.document_path ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  async function handle(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!v.deadline) return setError("Please set a deadline.");
    setSaving(true);
    try {
      await onSubmit({ ...v, deadline: new Date(v.deadline).toISOString() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handle} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Section n="01" title="Client details" hint="Copy these from the Outlook email signature.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company" required>
              <input
                className="field"
                required
                value={v.client_company}
                onChange={set("client_company")}
                placeholder="Acme Engineering Pvt Ltd"
              />
            </Field>
            <Field label="Contact person">
              <input
                className="field"
                value={v.contact_name}
                onChange={set("contact_name")}
                placeholder="Full name"
              />
            </Field>
            <Field label="Email">
              <input
                className="field"
                type="email"
                value={v.contact_email}
                onChange={set("contact_email")}
                placeholder="name@client.com"
              />
            </Field>
            <Field label="Phone">
              <input
                className="field"
                value={v.contact_phone}
                onChange={set("contact_phone")}
                placeholder="+91 …"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Location / address">
                <input
                  className="field"
                  value={v.client_location}
                  onChange={set("client_location")}
                  placeholder="City, site address"
                />
              </Field>
            </div>
          </div>
        </Section>

        <Section n="02" title="Project scope" hint="What the client is asking for.">
          <div className="space-y-4">
            <Field label="Project title" required>
              <input
                className="field"
                required
                value={v.project_title}
                onChange={set("project_title")}
                placeholder="e.g. HVAC retrofit — Block B"
              />
            </Field>
            <Field label="Scope of work">
              <textarea
                className="field min-h-40 leading-relaxed"
                value={v.project_scope}
                onChange={set("project_scope")}
                placeholder="Paste the requirements from the email: quantities, specs, deliverables, exclusions…"
              />
            </Field>
            <Field label="Internal notes">
              <textarea
                className="field min-h-20"
                value={v.notes}
                onChange={set("notes")}
                placeholder="Anything the team should know"
              />
            </Field>
          </div>
        </Section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
        <Section n="03" title="Tracking">
          <div className="space-y-4">
            <Field label="Reference">
              <input
                className="field tabular"
                required
                value={v.reference}
                onChange={set("reference")}
              />
            </Field>
            <Field label="Received on">
              <input
                className="field tabular"
                type="date"
                required
                value={v.received_on}
                onChange={set("received_on")}
              />
            </Field>
            <Field label="Submission deadline" required>
              <input
                className="field tabular"
                type="datetime-local"
                required
                value={v.deadline}
                onChange={set("deadline")}
              />
            </Field>
            <Field label="Status">
              <select className="field" value={v.status} onChange={set("status")}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Section>

        <Section n="04" title="Documents">
          <Field label="Folder path or link">
            <input
              className="field tabular text-xs"
              value={v.document_path}
              onChange={set("document_path")}
              placeholder="\\server\Enquiries\ENQ-2611-104"
            />
          </Field>
          <p className="mt-2 text-xs text-muted-foreground">
            Shared-drive path or a SharePoint / OneDrive link.
          </p>
        </Section>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" variant="signal" className="flex-1" disabled={saving}>
            {saving ? "Saving…" : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </aside>
    </form>
  );
}

function Section({
  n,
  title,
  hint,
  children,
}: {
  n: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="sheet p-5">
      <div className="mb-4 flex items-baseline gap-3 border-b border-border pb-3">
        <span className="eyebrow">{n}</span>
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && (
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">{hint}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">
        {label} {required && <span className="text-signal">*</span>}
      </span>
      {children}
    </label>
  );
}

export function cleanValues(v: EnquiryFormValues) {
  const blank = (s: string) => (s.trim() === "" ? null : s.trim());
  return {
    reference: v.reference.trim(),
    received_on: v.received_on,
    deadline: v.deadline,
    status: v.status,
    client_company: v.client_company.trim(),
    contact_name: blank(v.contact_name),
    contact_email: blank(v.contact_email),
    contact_phone: blank(v.contact_phone),
    client_location: blank(v.client_location),
    project_title: v.project_title.trim(),
    project_scope: blank(v.project_scope),
    notes: blank(v.notes),
    document_path: blank(v.document_path),
  };
}
