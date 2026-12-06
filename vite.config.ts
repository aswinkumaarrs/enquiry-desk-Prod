// @lovable.dev/vite-tanstack-config already includes TanStack Start,
// React, Tailwind, Nitro and the other required plugins.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  nitro: {
    // Vercel gets its own deployment output.
    // Local builds and Synology continue using a Node.js server.
    preset: process.env["VERCEL"] === "1" ? "vercel" : "node-server",
  },
  tanstackStart: {
    server: { entry: "server" },
  },
});
