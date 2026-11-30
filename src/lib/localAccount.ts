// Demo-mode (no Firebase) local credential — SHA-256 hash in localStorage only.
// Never a plaintext password, never transmitted anywhere.

import { markHasAccountOnDevice } from './accountFlag';

const KEY = 'lexo:credential';

export interface LocalAccount {
  email: string;
  name: string;
}

const hashPassword = async (password: string): Promise<string> => {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

export async function createLocalCredential(name: string, email: string, password: string): Promise<void> {
  const hash = await hashPassword(password);
  localStorage.setItem(KEY, JSON.stringify({ email: email.trim().toLowerCase(), name: name.trim(), hash, ts: Date.now() }));
  markHasAccountOnDevice();
}

/** Returns the local account when the password matches, otherwise null. */
export async function verifyLocalCredential(email: string, password: string): Promise<LocalAccount | null> {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  let saved: { email?: string; name?: string; hash?: string };
  try {
    saved = JSON.parse(raw) as typeof saved;
  } catch {
    return null;
  }
  const hash = await hashPassword(password);
  if (saved.email !== email.trim().toLowerCase() || saved.hash !== hash) return null;
  markHasAccountOnDevice();
  return { email: saved.email, name: saved.name ?? '' };
}
