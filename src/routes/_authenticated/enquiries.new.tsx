import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { createEnquiry, getAccess } from "@/lib/server-functions";
import { EnquiryForm, cleanValues } from "@/components/enquiry/enquiry-form";

export const Route = createFileRoute("/_authenticated/enquiries/new")({
  beforeLoad: async () => {
    const access = await getAccess();
    if (!access.isAdmin) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "New enquiry — Enquiry Desk" },
      { name: "description", content: "Log a new client enquiry from Outlook." },
      { property: "og:title", content: "New enquiry — Enquiry Desk" },
      { property: "og:description", content: "Log a new client enquiry from Outlook." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewEnquiry,
});

function NewEnquiry() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">New enquiry</h1>
      </div>
      <EnquiryForm
        submitLabel="Save enquiry"
        onCancel={() => navigate({ to: "/dashboard" })}
        onSubmit={async (v) => {
          const { id } = await createEnquiry({ data: cleanValues(v) });
          await qc.invalidateQueries({ queryKey: ["enquiries"] });
          toast.success("Enquiry saved — deadline clock started");
          navigate({ to: "/enquiries/$id", params: { id } });
        }}
      />
    </div>
  );
}
