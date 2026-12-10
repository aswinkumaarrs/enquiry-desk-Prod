import { useSession as getTanStackSession } from "@tanstack/react-start/server";

export type AppUser = {
  id: string;
  username: string;
  email: string;
};

export type AppSession = {
  user?: AppUser;
};

export function getSessionConfig() {
  const password = process.env["SESSION_SECRET"];
  if (!password || password.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters");
  }

  return {
    name: "enquiry-desk-session",
    password,
    maxAge: 60 * 60 * 24 * 7,
    cookie: {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production" && process.env["COOKIE_SECURE"] !== "false",      sameSite: "lax" as const,
      path: "/",
    },
  };
}

export async function getSession() {
  return getTanStackSession<AppSession>(getSessionConfig());
}

export async function getSessionUser(): Promise<AppUser | null> {
  const session = await getSession();
  return session.data.user ?? null;
}
