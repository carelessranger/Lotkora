// What a scanned barcode or QR code means. Pure.
// - VIN barcodes (door jamb, windshield) are Code 39 or Data Matrix; imports often add a leading "I" (18 characters).
// - Lotkora's own car tags: "https://lotkora.com/c/<car id>" (a QR any phone can read).
// - Anything else short is treated as the dealer's stock number (their own stock stickers).
import { checkVin, cleanVin } from './vin.js';

const CAR_LINK = /^(?:https?:\/\/(?:www\.)?lotkora\.com\/c\/|lotkora:car:)([0-9a-f-]{36})$/i;

export function readScan(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const link = text.match(CAR_LINK);
  if (link) return { kind: 'car', id: link[1].toLowerCase() };
  let v = cleanVin(text);
  if (v.length === 18 && v[0] === '1' && /^I/i.test(text)) v = v.slice(1); // the Code 39 import marker, read as "1"
  if (v.length === 18 && /^I/i.test(text)) v = v.slice(1);
  if (v.length === 17) {
    const c = checkVin(v);
    if (c.ok || c.warning) return { kind: 'vin', vin: c.vin, warning: c.ok ? null : c.why };
  }
  if (text.length <= 20 && /^[A-Za-z0-9-]+$/.test(text)) return { kind: 'stock', stock: text.toUpperCase() };
  return null;
}

// The link printed on a Lotkora car tag.
export const carTagUrl = (carId) => `https://lotkora.com/c/${carId}`;
