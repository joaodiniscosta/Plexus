import { sha256 } from "@noble/hashes/sha2.js";

const utf8 = new TextEncoder();
export const ofText = (text) => Array.from(sha256(utf8.encode(text)));

const CHUNK = 1 << 20;
const pause = () =>
  new Promise((r) => {
    setTimeout(r);
  });

/**
 * SHA-256 of a file, read in pieces so that a film weighs no more on memory
 * than a letter. `onProgress` gets a number from 0 to 1.
 */
export async function ofFile(file, onProgress = () => {}, signal) {
  const hasher = sha256.create();
  for (let at = 0; at < file.size; at += CHUNK) {
    signal?.throwIfAborted();
    hasher.update(new Uint8Array(await file.slice(at, at + CHUNK).arrayBuffer()));
    onProgress(Math.min(1, (at + CHUNK) / file.size));
    if (at % (CHUNK * 8) === 0) await pause();
  }
  return Array.from(hasher.digest());
}
