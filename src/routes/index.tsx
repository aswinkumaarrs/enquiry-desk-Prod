import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { getAccess } from "@/lib/server-functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Enquiry Desk — client enquiry tracker" },
      {
        name: "description",
        content:
          "Log enquiries from Outlook, watch deadlines count down and open project documents.",
      },
      { property: "og:title", content: "Enquiry Desk — client enquiry tracker" },
      {
        property: "og:description",
        content:
          "Log enquiries from Outlook, watch deadlines count down and open project documents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    getAccess()
      .then(({ user, isTeamMember }) => {
        navigate({
          to: user ? (isTeamMember ? "/dashboard" : "/access-denied") : "/auth",
          replace: true,
        });
      })
      .catch(() => navigate({ to: "/auth", replace: true }));
  }, [navigate]);

  return (
    <div className="grid min-h-screen place-items-center">
      <span className="eyebrow">Loading Enquiry Desk…</span>
    </div>
  );
}
