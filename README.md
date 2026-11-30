# Recon (working name)

Get used cars to the front line faster and stop leaving money on the table: one intake scan checks both sides of a
car's value (missed factory features and missed damage), and a shared board moves every car through recon.

## What's in the beta foundation
- **Recon board** (`src/app/index.js`): a column per stage, days in stage and in recon, late cars flagged, the backed-up stage named.
- **Add a car** (`src/app/intake.js`): VIN check digit, factory build lookup, the stages it needs.
- **Car page** (`src/app/car/[id].js`): suggested next stage when one is backed up, missed-features check against the listing, damage findings (AI suggestions need a person's confirm).
- **vin-build function** (`supabase/functions/vin-build`): MarketCheck NeoVIN build data (options + MSRP), NHTSA free decode as fallback, each VIN bought once.
- **Database** (`supabase/migrations`): groups → stores → people; cars, stage history, findings; row-level security per store.

## Run the tests
```
npm test
```

## Set up (owner)
1. Create a new Supabase project for this app (not Lintel's). Put its URL and anon key in `.env` (see `.env.example`).
2. Apply `supabase/migrations` and deploy `supabase/functions/vin-build`.
3. Add the MarketCheck key as a function secret: `MARKETCHECK_API_KEY`.
4. Create the Expo project and the first development build.

See docs/DATA_PROVIDERS.md for VIN data options and prices, and docs/ROADMAP.md for what comes next.
