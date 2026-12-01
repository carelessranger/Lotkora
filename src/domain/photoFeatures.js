// Features the AI can SEE in the walkaround photos (navigation screen, sunroof, leather, premium-audio badges...), so
// any car, any year, gets a missed-features check even when no factory build data exists for its VIN. Pure.
// Like damage, these are suggestions: a person confirms each before it counts.
import { mentioned } from './features.js';

// key → what to call it, other words a listing might use, and what the AI should look for.
export const PHOTO_FEATURES = {
  navigation: { label: 'Navigation', also: ['nav', 'gps'], look: 'a map on the screen or a NAV button' },
  backup_camera: { label: 'Backup camera', also: ['rear camera', 'rearview camera', 'back up camera', 'backup cam'], look: 'a camera lens above the rear plate or a camera view on screen' },
  sunroof: { label: 'Sunroof', also: ['moonroof', 'moon roof', 'sun roof'], look: 'a glass panel in the roof' },
  panoramic_roof: { label: 'Panoramic roof', also: ['panoramic', 'pano roof'], look: 'a glass roof over both rows' },
  solar_roof: { label: 'Solar roof', also: ['solar panel roof'], look: 'solar cells on the roof' },
  leather_seats: { label: 'Leather seats', also: ['leather', 'leatherette'], look: 'leather or leather-look seats' },
  heated_seats: { label: 'Heated seats', also: ['heated'], look: 'seat-heater buttons or switches' },
  premium_audio: { label: 'Premium audio', also: ['jbl', 'bose', 'harman', 'bang and olufsen', 'mark levinson', 'burmester', 'infinity', 'rockford', 'alpine', 'premium sound'], look: 'a JBL, Bose, Harman or similar speaker badge' },
  head_up_display: { label: 'Head-up display', also: ['hud', 'heads up', 'heads-up'], look: 'a head-up display projected on the windshield' },
  third_row: { label: 'Third-row seating', also: ['third row', '3rd row', '7 passenger', '8 passenger'], look: 'a third row of seats' },
  tow_hitch: { label: 'Tow hitch', also: ['tow package', 'towing', 'hitch', 'trailer'], look: 'a trailer hitch receiver' },
  roof_rails: { label: 'Roof rails', also: ['roof rack', 'crossbars'], look: 'rails or a rack on the roof' },
  running_boards: { label: 'Running boards', also: ['side steps', 'nerf bars', 'step bars'], look: 'steps under the doors' },
  bed_liner: { label: 'Bed liner', also: ['bedliner', 'spray in liner', 'spray-in liner'], look: 'a liner in a truck bed' },
  tonneau_cover: { label: 'Tonneau cover', also: ['tonneau', 'bed cover'], look: 'a cover over a truck bed' },
  upgraded_wheels: { label: 'Upgraded wheels', also: ['alloy wheels', 'alloys', 'premium wheels', 'chrome wheels'], look: 'large or premium alloy wheels, not basic steel or covers' },
};
export const FEATURE_KEYS = Object.keys(PHOTO_FEATURES);

// The lines added to each photo's prompt.
export const featurePromptLines = () => [
  'Also list equipment you can clearly see in this photo, using only these keys:',
  FEATURE_KEYS.map((k) => `${k} (${PHOTO_FEATURES[k].look})`).join('; ') + '.',
  'Only list what is plainly visible; never guess from the model name.',
];

// The model's reply → feature keys we accept (known keys only, no repeats).
export function parseFeatures(data) {
  const list = Array.isArray(data?.features) ? data.features : [];
  return [...new Set(list.map((k) => String(k ?? '').trim().toLowerCase()).filter((k) => PHOTO_FEATURES[k]))];
}

// New features from a photo → finding rows (suggested), skipping keys the car already has on file.
export function featureRows(keys, { carId, photoId, onFile = [] }) {
  const have = new Set(onFile);
  return keys.filter((k) => !have.has(k)).map((k) => ({
    car_id: carId,
    kind: 'missing_feature',
    label: PHOTO_FEATURES[k].label,
    damage_type: k, // which feature, so a re-scan doesn't add it twice
    status: 'suggested',
    source: 'ai',
    photo_id: photoId ?? null,
  }));
}

// Is a seen feature in the listing? By its name or any of the other words listings use for it.
export function featureListed(key, listing) {
  const f = PHOTO_FEATURES[key];
  if (!f) return false;
  return [f.label, ...f.also].some((name) => mentioned({ name }, listing) || String(listing ?? '').toLowerCase().includes(name.toLowerCase()));
}

// Confirmed photo features vs the listing → { missing: [labels], listed: [labels] }.
export function photoFeatureCheck(findings, listing) {
  const seen = (findings ?? []).filter((f) => f.kind === 'missing_feature' && f.source === 'ai' && f.status === 'confirmed' && PHOTO_FEATURES[f.damage_type]);
  const missing = seen.filter((f) => !featureListed(f.damage_type, listing)).map((f) => f.label);
  const listed = seen.filter((f) => featureListed(f.damage_type, listing)).map((f) => f.label);
  return { missing, listed };
}
