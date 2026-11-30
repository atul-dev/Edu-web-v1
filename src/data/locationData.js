// ─────────────────────────────────────────────────────────
// 📍 EDIT THIS FILE to set the institute's Google Maps location.
//
// The easiest way (recommended):
//   1. Open Google Maps, search for the institute, tap "Share"
//   2. Copy the link (looks like https://maps.app.goo.gl/xxxx)
//   3. Paste it into `mapsLink` below
//
// For a pin in the exact spot, also add latitude/longitude:
//   Right-click the spot in Google Maps → click the numbers at the top
//   (e.g. 18.5204, 73.8567) to copy them → paste into lat / lng.
//
// Anything left empty falls back to searching the address.
// ─────────────────────────────────────────────────────────

import { INSTITUTE } from './instituteData';

export const LOCATION = {
  // Shown on the site and used for search if nothing else is filled in
  address: INSTITUTE.address,

  // Optional: your Google Maps share link (opens your exact listing)
  mapsLink: 'https://maps.app.goo.gl/V761MXcAqGggqsF59',

  // Optional: exact coordinates for the map pin and directions
  lat: 30.26291324252495, // e.g. 18.5204
  lng: 78.03208698285647, // e.g. 73.8567,30.26291324252495, 78.03208698285647

  // Show the small embedded map preview on the page
  showMap: true,
};

// ── Helpers (no need to edit below) ──────────────────────

const hasCoords = LOCATION.lat != null && LOCATION.lng != null;

// What Google Maps should look for: exact coordinates, else the address
const target = hasCoords ? `${LOCATION.lat},${LOCATION.lng}` : LOCATION.address;

/** Opens the place in Google Maps (app on phones, website on desktop). */
export const mapsOpenUrl =
  LOCATION.mapsLink ||
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`;

/** Opens turn-by-turn directions from the visitor's current location. */
export const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  target
)}`;

/** Embeddable map preview (no API key needed). */
export const mapsEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(
  target
)}&z=16&output=embed`;
