import { createFileRoute } from "@tanstack/react-router";
import { RecruitmentStatus } from "@/components/enquiry/recruitment-status";

export const Route = createFileRoute("/_authenticated/recruitment-status")({
  head: () => ({
    meta: [
      { title: "Recruitment status — Enquiry Desk" },
      { name: "description", content: "Track recruitment candidates and application progress." },
    ],
  }),
  component: RecruitmentStatusPage,
});

function RecruitmentStatusPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">People</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Recruitment status</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Track candidate occupation, shortlist, offer, medical report and visa progress.
        </p>
      </header>
      <RecruitmentStatus />
    </div>
  );
}
