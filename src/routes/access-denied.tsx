import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { signOut } from "@/lib/server-functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/access-denied")({
  component: AccessDenied,
});

function AccessDenied() {
  const navigate = useNavigate();

  async function leave() {
    await signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="sheet w-full max-w-md space-y-4 p-6 text-center">
        <h1 className="text-xl font-semibold">Team access required</h1>
        <p className="text-sm text-muted-foreground">
          This account is not on the Enquiry Desk team list. Ask an administrator to approve your
          email in SQL Server.
        </p>
        <Button onClick={leave}>Sign out</Button>
      </div>
    </div>
  );
}
