/**
 * Σύντομο, ήπιο ηχητικό σήμα (+ δόνηση όπου υπάρχει), π.χ. «ο άλλος άρχισε να γράφει».
 * Ποτέ μόνο του: κάθε σήμα έχει και οπτική ένδειξη στην οθόνη (WCAG 1.3.3).
 */

let context: AudioContext | null = null;

export function playCue() {
  if (typeof window === "undefined") return;
  try {
    context ??= new AudioContext();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.13);
  } catch {
    /* χωρίς ήχο: η οπτική ένδειξη αρκεί */
  }
  navigator.vibrate?.(40);
}
