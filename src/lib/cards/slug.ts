const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/**
 * A random public code for a card's link, e.g. "k3Xq9TzB2m". Ten characters
 * from 62 give about 8 × 10^17 codes, so links cannot be guessed by counting.
 * Uses rejection sampling so every character is equally likely.
 */
export function newSlug(length = 10): string {
  let out = "";
  const bytes = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < 248 && out.length < length) out += ALPHABET[b % 62]; // 248 = 4 × 62
    }
  }
  return out;
}

/** Same pattern as the database check on cards.slug. */
export const SLUG_PATTERN = /^[A-Za-z0-9]{8,32}$/;
