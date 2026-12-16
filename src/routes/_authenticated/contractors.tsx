import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DoorOpen,
  FileText,
  Lamp,
  Plus,
  Search,
  Sparkles,
  Square,
  Layers3,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  createSubcontractor,
  listSubcontractors,
  type SubcontractorInput,
} from "@/lib/server-functions";
import { usePermissions } from "@/components/enquiry/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/contractors")({
  head: () => ({
    meta: [
      { title: "Subcontractors — Enquiry Desk" },
      { name: "description", content: "Browse subcontractors by trade and view company profiles." },
    ],
  }),
  component: SubcontractorsPage,
});

const categories = [
  {
    value: "furniture",
    label: "Furniture",
    description: "Custom joinery, cabinetry and fitted furniture",
    icon: Layers3,
  },
  {
    value: "doors",
    label: "Doors",
    description: "Door supply, installation and hardware",
    icon: DoorOpen,
  },
  {
    value: "gypsum",
    label: "Gypsum works",
    description: "Partitions, ceilings and gypsum finishing",
    icon: Square,
  },
  {
    value: "glass",
    label: "Glass",
    description: "Glazing, mirrors and glass partitions",
    icon: Sparkles,
  },
  {
    value: "floor_polishing",
    label: "Floor polishing",
    description: "Stone, tile and floor restoration",
    icon: FileText,
  },
  {
    value: "lighting",
    label: "Lights",
    description: "Lighting fixtures, controls and installation",
    icon: Lamp,
  },
  {
    value: "others",
    label: "Others",
    description: "Additional trades and specialist services",
    icon: Wrench,
  },
] as const satisfies readonly {
  value: SubcontractorInput["category"];
  label: string;
  description: string;
  icon: LucideIcon;
}[];

const blankForm: SubcontractorInput = {
  category: "furniture",
  company_name: "",
  contact_name: "",
  contact_email: "",
  contact_phone: "",
  location: "",
  notes: "",
  company_profile_path: "",
};

function SubcontractorsPage() {
  const queryClient = useQueryClient();
  const { isAdmin } = usePermissions();
  const contractorsQuery = useQuery({
    queryKey: ["subcontractors"],
    queryFn: () => listSubcontractors(),
  });
  const [activeCategory, setActiveCategory] = useState<SubcontractorInput["category"]>("furniture");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [profilePath, setProfilePath] = useState<string | null>(null);
  const [form, setForm] = useState<SubcontractorInput>(blankForm);

  const contractors = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (contractorsQuery.data ?? []).filter((contractor) => {
      if (contractor.category !== activeCategory) return false;
      return (
        !query ||
        `${contractor.company_name} ${contractor.contact_name ?? ""} ${contractor.location ?? ""}`
          .toLowerCase()
          .includes(query)
      );
    });
  }, [activeCategory, contractorsQuery.data, search]);

  const mutation = useMutation({
    mutationFn: (input: SubcontractorInput) => createSubcontractor({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subcontractors"] });
      setAdding(false);
      setForm({ ...blankForm, category: activeCategory });
    },
  });

  const category = categories.find((item) => item.value === activeCategory)!;

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({
      ...form,
      contact_name: form.contact_name || null,
      contact_email: form.contact_email || null,
      contact_phone: form.contact_phone || null,
      location: form.location || null,
      notes: form.notes || null,
      company_profile_path: form.company_profile_path || null,
    });
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Trade directory</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Subcontractors</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Keep trusted trade partners and their company profiles together, organized by service.
          </p>
        </div>
        <Button
          variant="signal"
          disabled={!isAdmin}
          onClick={() => {
            setForm({ ...blankForm, category: activeCategory });
            setAdding(true);
          }}
        >
          <Plus /> Add subcontractor
        </Button>
      </header>

      <div className="space-y-8">
        <section
          aria-label="Subcontractor categories"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {categories.map((item) => {
            const Icon = item.icon;
            const count = (contractorsQuery.data ?? []).filter(
              (contractor) => contractor.category === item.value,
            ).length;
            const isActive = item.value === activeCategory;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setActiveCategory(item.value)}
                aria-pressed={isActive}
                className={`sheet flex min-h-28 items-start gap-3 p-4 text-left transition-colors hover:bg-accent ${
                  isActive ? "border-signal ring-1 ring-signal/30" : ""
                }`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium">{item.label}</span>
                    <span className="tabular text-xs text-muted-foreground">{count}</span>
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </section>

        <section className="sheet overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div>
              <p className="eyebrow">Selected trade</p>
              <h2 className="mt-1 text-lg font-semibold">{category.label}</h2>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search subcontractors"
                className="pl-8"
                placeholder="Search company or contact"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {contractorsQuery.isPending ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Loading subcontractors…</p>
          ) : contractorsQuery.isError ? (
            <p role="alert" className="p-8 text-center text-sm text-destructive">
              Unable to load subcontractors. Please try again.
            </p>
          ) : contractors.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <p className="text-sm font-medium">
                {search
                  ? "No matching subcontractors"
                  : `No ${category.label.toLowerCase()} contractors yet`}
              </p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {search
                  ? "Try another company, contact or location."
                  : "Add a trade partner to keep their contact details and company profile close at hand."}
              </p>
              {!search && (
                <Button size="sm" variant="outline" disabled={!isAdmin} onClick={() => setAdding(true)}>
                  <Plus /> Add first subcontractor
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {contractors.map((contractor) => (
                <article
                  key={contractor.id}
                  className="rounded-lg border border-border bg-background p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow">Company</p>
                      <h3 className="mt-1 break-words text-lg font-semibold tracking-tight">
                        {contractor.company_name}
                      </h3>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="shrink-0"
                      disabled={!contractor.company_profile_path}
                      onClick={() => setProfilePath(contractor.company_profile_path)}
                    >
                      <FileText /> Open profile
                    </Button>
                  </div>

                  <dl className="mt-4 grid gap-x-4 gap-y-3 rounded-md bg-accent/50 p-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground">Contact person</dt>
                      <dd className="mt-0.5 break-words">
                        {contractor.contact_name || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground">Phone</dt>
                      <dd className="mt-0.5 break-words">
                        {contractor.contact_phone || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground">Email</dt>
                      <dd className="mt-0.5 break-words">
                        {contractor.contact_email ? (
                          <a
                            className="hover:text-foreground"
                            href={`mailto:${contractor.contact_email}`}
                          >
                            {contractor.contact_email}
                          </a>
                        ) : (
                          "Not provided"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-muted-foreground">Location</dt>
                      <dd className="mt-0.5 break-words">
                        {contractor.location || "Not provided"}
                      </dd>
                    </div>
                  </dl>

                  <section className="mt-4 border-t border-border pt-3">
                    <h4 className="eyebrow">Notes</h4>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                      {contractor.notes || "No notes added."}
                    </p>
                  </section>

                  {contractor.company_profile_path && (
                    <div className="mt-3 border-t border-border pt-3">
                      <p className="eyebrow">Company profile file</p>
                      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                        {contractor.company_profile_path}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add subcontractor</DialogTitle>
            <DialogDescription>
              Save a trade partner’s contact details and a web-accessible company profile link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Trade
              <select
                className="field"
                value={form.category}
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value as SubcontractorInput["category"],
                  })
                }
              >
                {categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Company name *
              <Input
                required
                maxLength={200}
                value={form.company_name}
                onChange={(event) => setForm({ ...form, company_name: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Contact person
              <Input
                maxLength={200}
                value={form.contact_name ?? ""}
                onChange={(event) => setForm({ ...form, contact_name: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Phone
              <Input
                type="tel"
                maxLength={100}
                value={form.contact_phone ?? ""}
                onChange={(event) => setForm({ ...form, contact_phone: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Email
              <Input
                type="email"
                maxLength={320}
                value={form.contact_email ?? ""}
                onChange={(event) => setForm({ ...form, contact_email: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Location
              <Input
                maxLength={300}
                value={form.location ?? ""}
                onChange={(event) => setForm({ ...form, location: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Company profile file URL or path
              <Input
                type="text"
                maxLength={1000}
                placeholder="https://… or a shared-drive path"
                value={form.company_profile_path ?? ""}
                onChange={(event) => setForm({ ...form, company_profile_path: event.target.value })}
              />
              <span className="text-xs text-muted-foreground">
                Web links can be previewed here. Shared-drive paths are saved for reference but
                cannot be rendered in a browser.
              </span>
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Notes
              <Textarea
                maxLength={2000}
                rows={3}
                value={form.notes ?? ""}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </label>
            {mutation.isError && (
              <div role="alert" className="sm:col-span-2">
                <p className="text-sm font-medium text-destructive">
                  Unable to save subcontractor:{" "}
                  {mutation.error instanceof Error && mutation.error.message
                    ? mutation.error.message
                    : "The server returned an unknown error."}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  If the message mentions a missing procedure or denied permission, run
                  sql/subcontractors.sql and grant the app login access to its procedures.
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="signal" disabled={mutation.isPending || !isAdmin}>
                {mutation.isPending ? "Saving…" : "Save subcontractor"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={profilePath !== null} onOpenChange={(open) => !open && setProfilePath(null)}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Company profile</DialogTitle>
            <DialogDescription className="break-all">{profilePath}</DialogDescription>
          </DialogHeader>
          {profilePath && /^https?:\/\//i.test(profilePath) ? (
            <div className="space-y-3">
              <iframe
                title="Company profile document"
                src={profilePath}
                referrerPolicy="no-referrer"
                className="h-[65vh] w-full rounded-md border border-border bg-white"
              />
              <a
                className="text-sm text-signal underline underline-offset-4"
                href={profilePath}
                target="_blank"
                rel="noreferrer"
              >
                Open in a new tab if the document cannot be previewed here
              </a>
            </div>
          ) : (
            <p className="rounded-md border border-border bg-accent p-4 text-sm text-muted-foreground">
              This is a shared-drive path. Browsers cannot display local or network file paths; use
              a web-accessible document URL to preview it here.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
