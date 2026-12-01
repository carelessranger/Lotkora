# Lotkora

Get used cars to the front line faster and stop leaving money on the table: one intake scan checks both sides of a
car's value (missed factory features and missed damage), and a shared board moves every car through recon.

## What's in the beta
- **Sign-in and stores** (`src/screens`, `src/app/team.js`): email code sign-in, create the group and first store, invite people by email (they join when they sign in), store goal days.
- **Recon board** (`src/app/index.js`): a column per stage, days in stage and in recon, late cars flagged, the backed-up stage named.
- **Scanner** (`src/app/scan.js`): VIN barcodes (door jamb, windshield), Lotkora car tags and stock stickers; opens the car or starts intake.
- **Add a car** (`src/app/intake.js`): VIN check digit, factory build lookup, the stages it needs.
- **Car page** (`src/app/car/[id].js`): window sticker (base price, options with prices, total MSRP), missed-features check, suggested next stage, printable car tag.
- **Damage walkaround and report** (`src/app/walkaround`, `src/app/report`): ten guided photos, AI-suggested damage by panel, a person confirms each, priced from the store's past jobs, shareable report.
- **Past repair orders** (`src/app/import.js`): CSV import with column matching; what the store really pays per repair, used for estimates.
- **Server**: `vin-build` (MarketCheck build data, NHTSA fallback, each VIN bought once), `damage-scan` (Claude vision on new photos).
- **Website** (`site/`): lotkora.com landing, privacy, support, printable car tags.

## Scripts (run on the Mac)
- `scripts/setup-supabase.sh`: tables, security rules and server functions (safe to rerun after updates).
- `scripts/set-secret.sh NAME`: save a server key (ANTHROPIC_API_KEY, MARKETCHECK_API_KEY), pasted hidden.
- `scripts/deploy-site.sh`: put lotkora.com live on Cloudflare.

## Run the tests
```
npm test
```
