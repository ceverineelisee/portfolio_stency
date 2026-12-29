import { projects } from "./content";
/** Découpage du film, en « écrans » de scroll. */
const PER = 0.45;
const ride = 1.3;
const rideEnd = ride + (projects.length - 1) * PER + 0.3;
const tunnel = rideEnd + 0.8;
const tunnelEnd = tunnel + 3.6;
const about = tunnelEnd + 0.7;
const aboutEnd = about + 1.9; // le temps de lire
const end = aboutEnd + 1.1;
export const T = { PER, ride, rideEnd, tunnel, tunnelEnd, about, aboutEnd, end, total: end + 0.25 };

export type Phase = "hero" | "ride" | "tunnel" | "about" | "fade" | "end" | "cut";
export function phaseAt(s: number): Phase {
  if (s < 0.35) return "hero";
  if (s > T.ride - 0.3 && s < T.rideEnd) return "ride";
  if (s > T.tunnel && s < T.tunnelEnd) return "tunnel";
  if (s > T.about - 0.3 && s < T.aboutEnd) return "about";
  if (s > T.end - 0.35) return "end";
  if (s >= T.aboutEnd) return "fade"; // l’écran devient clair
  return "cut";
}
export const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Position flottante dans la spirale : marque un arrêt sur chaque projet. */
export function focusAt(s: number) {
  const x = Math.min(projects.length - 1, Math.max(0, (s - T.ride) / T.PER));
  const i = Math.floor(x);
  return i + ss(0.22, 0.78, x - i) + Math.max(0, s - T.rideEnd) * 6;
}
