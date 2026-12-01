# Lotkora (lotkora.com): the dealer recon app

A used-car reconditioning app for franchise dealers: missed-features check from the VIN, damage walkaround, recon
board, smart routing. Owner: Elijah Burr (Crafted Chaos Labs). He is not a programmer: explain results in plain words.

## Hard rule: separate from Lintel
- No code, database, keys, buckets or accounts shared with Lintel (carelessranger/lintel). Never import from it,
  never copy its files in, never point at its Supabase project. Ideas can be re-built here from scratch.
- This app has its own Supabase project, Expo project, bundle id (com.craftedchaoslabs.lotkora) and App Store listing.

## How to build
- Expo / React Native (Expo 58, expo-router), Supabase (Postgres + Edge Functions). JavaScript; logic pure and tested.
- Pure logic lives in src/domain (no React Native) with Node tests in test/ (`npm test`). Screens in src/app.
- Paid data (VIN build data) is only called from Supabase functions, with the key as a function secret; results are
  kept in vin_builds so a VIN is never bought twice.
- Migrations are additive. Never apply one to a remote project, deploy a function or change a secret without the
  owner's OK in that task.
- Test data is made up. Never real customer names, VINs from customer cars, addresses or phone numbers.
- AI findings are suggestions: a person confirms damage before it counts or reaches an estimate.

## Branches
New work branches off main; merge finished, tested work within 1–2 days; never force-push or delete branches without
the owner's OK.
