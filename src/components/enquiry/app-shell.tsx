import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { LogOut, Plus } from "lucide-react";
import { getAccess, signOut as signOutFn } from "@/lib/server-functions";
import { Button } from "@/components/ui/button";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    getAccess().then(({ user }) => setEmail(user?.email ?? null));
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOutFn();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-5">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <span className="grid size-6 place-items-center rounded-sm bg-primary text-[11px] font-semibold text-primary-foreground tabular">
              E
            </span>
            <span className="text-sm font-semibold tracking-tight">Enquiry Desk</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              to="/dashboard"
              className="rounded-sm px-2.5 py-1.5 text-muted-foreground hover:text-foreground"
              activeProps={{ className: "rounded-sm px-2.5 py-1.5 text-foreground bg-accent" }}
            >
              Dashboard
            </Link>
            <Link
              to="/contractors"
              className="rounded-sm px-2.5 py-1.5 text-muted-foreground hover:text-foreground"
              activeProps={{ className: "rounded-sm px-2.5 py-1.5 text-foreground bg-accent" }}
            >
              Subcontractors
            </Link>
            <Link
              to="/recruitment-status"
              className="rounded-sm px-2.5 py-1.5 text-muted-foreground hover:text-foreground"
              activeProps={{ className: "rounded-sm px-2.5 py-1.5 text-foreground bg-accent" }}
            >
              Recruitment status
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Button asChild size="sm" variant="signal">
              <Link to="/enquiries/new">
                <Plus /> New enquiry
              </Link>
            </Button>
            <span className="hidden text-xs text-muted-foreground md:inline">{email}</span>
            <Button
              size="icon"
              variant="ghost"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8">{children}</main>
    </div>
  );
}
