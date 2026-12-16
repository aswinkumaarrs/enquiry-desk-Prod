import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { getAccess, updateEnquiry } from "@/lib/server-functions";
import { enquiryQuery } from "@/lib/enquiries";
import { EnquiryForm, cleanValues } from "@/components/enquiry/enquiry-form";

export const Route = createFileRoute("/_authenticated/enquiries/edit/$id")({
  beforeLoad: async () => {
    const access = await getAccess();
    if (!access.isAdmin) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Edit enquiry — Enquiry Desk" },
      {
        name: "description",
        content: "Update client details, scope, deadline or document folder.",
      },
      { property: "og:title", content: "Edit enquiry — Enquiry Desk" },
      {
        property: "og:description",
        content: "Update client details, scope, deadline or document folder.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(enquiryQuery(params.id));
    if (!data) throw notFound();
  },
  component: EditEnquiry,
});

function EditEnquiry() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(enquiryQuery(id));
  const navigate = useNavigate();
  const qc = useQueryClient();
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/enquiries/$id"
          params={{ id }}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> {data.reference}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit enquiry</h1>
      </div>
      <EnquiryForm
        initial={data}
        submitLabel="Save changes"
        onCancel={() => navigate({ to: "/enquiries/$id", params: { id } })}
        onSubmit={async (v) => {
          await updateEnquiry({ data: { id, values: cleanValues(v) } });
          await qc.invalidateQueries({ queryKey: ["enquiries"] });
          toast.success("Changes saved");
          navigate({ to: "/enquiries/$id", params: { id } });
        }}
      />
    </div>
  );
}
