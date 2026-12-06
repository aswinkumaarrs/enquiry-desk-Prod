import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { getAccess, signIn } from "@/lib/server-functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Enquiry Desk" },
      { name: "description", content: "Sign in to your team's enquiry tracker." },
      { property: "og:title", content: "Sign in — Enquiry Desk" },
      { property: "og:description", content: "Sign in to your team's enquiry tracker." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const accountRequestHref = `mailto:aswinkumaarrs@gmail.com?${new URLSearchParams({
  subject: "Enquiry Desk account request",
  body: "Please create an Enquiry Desk account for me.\n\nName:\nWork email:\n",
})}`;

function AuthPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getAccess()
      .then(({ user, isTeamMember }) => {
        if (user) navigate({ to: isTeamMember ? "/dashboard" : "/access-denied", replace: true });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not check sign-in status");
      });
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { isTeamMember } = await signIn({ data: { identifier, password } });
      navigate({ to: isTeamMember ? "/dashboard" : "/access-denied", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between border-r border-border bg-secondary p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid size-6 place-items-center rounded-sm bg-primary text-[11px] font-semibold text-primary-foreground tabular">
            E
          </span>
          <span className="text-sm font-semibold">Enquiry Desk</span>
        </div>
        <div className="max-w-md space-y-6">
          <p className="eyebrow">Enquiry register</p>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight">
            Every enquiry, every deadline — on one sheet.
          </h1>
          <div className="space-y-2 border-t border-rule pt-6">
            {[
              ["ENQ-2611-104", "Cooling tower refurb", "1d 6h left", "text-urgent"],
              ["ENQ-2611-097", "Fire suppression — Plant 3", "4d 2h left", "text-soon"],
              ["ENQ-2610-088", "Substation civil works", "12d 0h left", "text-ok"],
            ].map(([ref, title, left, cls]) => (
              <div key={ref} className="flex items-center gap-4 text-sm">
                <span className="tabular w-28 text-xs text-muted-foreground">{ref}</span>
                <span className="flex-1 truncate">{title}</span>
                <span className={`tabular text-xs ${cls}`}>{left}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Internal use only.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Sign in</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Use your Enquiry Desk username and password.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block space-y-1.5 text-sm">
              <span>Username or email</span>
              <input
                autoComplete="username"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                onChange={(event) => setIdentifier(event.target.value)}
                required
                value={identifier}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span>Password</span>
              <input
                autoComplete="current-password"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            <Button className="w-full" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          <Button asChild className="w-full" variant="outline">
            <a href={accountRequestHref}>Request an account</a>
          </Button>
          {error && (
            <p role="alert" className="rounded-md bg-overdue-soft px-3 py-2 text-sm text-overdue">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Accounts are created by an administrator. Only approved team accounts can view enquiry
            data.
          </p>
        </div>
      </div>
    </div>
  );
}
