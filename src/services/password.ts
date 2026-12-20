import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { getRandomBytesAsync } from 'expo-crypto';

const algorithm = 'pbkdf2-sha256';
const iterations = 600_000;

export type PasswordHash = {
  algorithm: typeof algorithm;
  iterations: typeof iterations;
  salt: string;
  hash: string;
};

export function isPasswordHash(value: unknown): value is PasswordHash {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return item.algorithm === algorithm && item.iterations === iterations &&
    typeof item.salt === 'string' && /^[0-9a-f]{32}$/.test(item.salt) &&
    typeof item.hash === 'string' && /^[0-9a-f]{64}$/.test(item.hash);
}

function derive(password: string, salt: Uint8Array) {
  return pbkdf2Async(sha256, password, salt, { c: iterations, dkLen: 32 });
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  const salt = await getRandomBytesAsync(16);
  const hash = await derive(password, salt);
  return { algorithm, iterations, salt: bytesToHex(salt), hash: bytesToHex(hash) };
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  const actual = await derive(password, hexToBytes(stored.salt));
  const expected = hexToBytes(stored.hash);
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}
