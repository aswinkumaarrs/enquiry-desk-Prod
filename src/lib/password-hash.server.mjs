import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const saltLength = 16;
const hashLength = 64;
const scryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function deriveHash(password, salt) {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, hashLength, scryptOptions, (error, hash) => {
      if (error) reject(error);
      else resolve(hash);
    });
  });
}

export async function createPasswordHash(password) {
  const salt = randomBytes(saltLength);
  return { salt, hash: await deriveHash(password, salt) };
}

export async function verifyPassword(password, salt, expectedHash) {
  const actualHash = await deriveHash(password, salt);
  return actualHash.length === expectedHash.length && timingSafeEqual(actualHash, expectedHash);
}
