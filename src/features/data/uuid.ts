/**
 * Τυχαίο UUID v4 που δουλεύει ΠΑΝΤΟΥ. Ιδιοκτησία: `backend`.
 *
 * Το `crypto.randomUUID()` υπάρχει μόνο σε ασφαλή διεύθυνση (https ή localhost). Στο κινητό, μέσω
 * http://192.168.x.x:3000, ΔΕΝ υπάρχει, και η συνομιλία δεν άνοιγε (29/11/2026). Το
 * `crypto.getRandomValues()` υπάρχει παντού, οπότε το χρησιμοποιούμε ως εναλλακτική.
 */
export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // έκδοση 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // παραλλαγή RFC 4122
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
