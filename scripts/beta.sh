#!/usr/bin/env bash
# One command: put Lotkora on TestFlight so testers (Elijah's brother) can install it like a normal app.
#   bash ~/Developer/dealer-recon/scripts/beta.sh
# What it does:
#   1. gets the newest code
#   2. updates the VIN lookup and damage scanner on Lotkora's own Supabase project
#   3. builds the iPhone app on Expo's servers (about 20-40 min) and sends it to TestFlight
# The first time it asks you to sign in to Expo and to your Apple developer account, and to let it create the
# Lotkora app and its certificates. Say yes to those. Nothing here touches Lintel.
set -euo pipefail
REF="grocscaostvlzktfwpcy"
DIR="$HOME/Developer/dealer-recon"
cd "$DIR"
if [ -z "${LOTKORA_UPDATED:-}" ]; then
  git checkout -q -- package.json package-lock.json 2>/dev/null || true
  git checkout -q main && git pull -q --ff-only
  LOTKORA_UPDATED=1 exec bash "$DIR/scripts/beta.sh"
fi
if grep -rqs "vnkizwobiwrnwumeterq" supabase/ app.config.js .env 2>/dev/null; then echo "✖ Found Lintel's project id here. Stopping." && exit 1; fi
npm install --legacy-peer-deps --no-audit --no-fund >/dev/null

echo "▶ 1/3 Updating the server functions (VIN lookup and damage scanner)"
npx -y supabase@3.4.0 functions deploy vin-build damage-scan --project-ref "$REF"

echo "▶ 2/3 Signing in to Expo"
npx -y eas-cli@latest whoami >/dev/null 2>&1 || npx -y eas-cli@latest login
if [ ! -f eas-project.json ]; then
  OUT=$(npx -y eas-cli@latest init --non-interactive --force 2>&1 || true)
  echo "$OUT" | tail -5
  ID=$(echo "$OUT" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | tail -1)
  if [ -z "$ID" ]; then echo "✖ Couldn't create the Expo project. Tell Claude: check terminal." && exit 1; fi
  printf '{ "projectId": "%s" }\n' "$ID" > eas-project.json
  echo "✔ Expo project: $ID"
fi

echo "▶ 3/3 Building for iPhone and sending to TestFlight (20-40 minutes; you can walk away once it says 'Build queued')"
EXPO_NO_TYPESCRIPT_SETUP=1 npx -y eas-cli@latest build --platform ios --profile production --auto-submit
echo "✔ Sent to TestFlight. Apple takes ~10-30 more minutes to process it, then add testers in App Store Connect."
