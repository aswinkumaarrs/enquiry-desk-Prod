import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getAccess } from "@/lib/server-functions";
import { AppShell } from "@/components/enquiry/app-shell";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const access = await getAccess();
    if (!access.user) throw redirect({ to: "/auth" });
    if (!access.isTeamMember) throw redirect({ to: "/access-denied" });
    return { user: access.user };
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
