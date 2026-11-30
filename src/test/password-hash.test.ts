import { describe, expect, it } from "vitest";
import { createPasswordHash, verifyPassword } from "../lib/password-hash.server.mjs";

describe("password hashing", () => {
  it("verifies the correct password and rejects a different one", async () => {
    const { salt, hash } = await createPasswordHash("a long test password");

    await expect(verifyPassword("a long test password", salt, hash)).resolves.toBe(true);
    await expect(verifyPassword("incorrect password", salt, hash)).resolves.toBe(false);
  });
});
