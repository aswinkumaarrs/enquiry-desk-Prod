import type { Buffer } from "node:buffer";

export function createPasswordHash(password: string): Promise<{ salt: Buffer; hash: Buffer }>;
export function verifyPassword(
  password: string,
  salt: Buffer,
  expectedHash: Buffer,
): Promise<boolean>;
