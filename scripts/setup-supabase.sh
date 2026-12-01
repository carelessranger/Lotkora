#!/usr/bin/env bash
# One command to set up the dealer app's OWN Supabase project (never Lintel's): link it, create the tables and
# security rules, and deploy the VIN lookup. Run from anywhere on the Mac:
#   bash ~/Developer/dealer-recon/scripts/setup-supabase.sh
# It asks once for the database password (the one Supabase generated when the project was made).
set -euo pipefail
REF="grocscaostvlzktfwpcy"   # dealer-recon project (Crafted Chaos org)
DIR="$HOME/Developer/dealer-recon"

if [ ! -d "$DIR/.git" ]; then
  echo "▶ Getting the dealer app code"
  git clone https://github.com/carelessranger/lotkora "$DIR"
fi
cd "$DIR"
# Update first, then run the NEW copy of this script (bash keeps reading the old one otherwise).
if [ -z "${LOTKORA_UPDATED:-}" ]; then git pull --ff-only; LOTKORA_UPDATED=1 exec bash "$DIR/scripts/setup-supabase.sh"; fi

# Guard: never touch Lintel's project from here.
if grep -rqs "vnkizwobiwrnwumeterq" supabase/ app.config.js .env 2>/dev/null; then
  echo "✖ Found Lintel's project id in this folder. Stopping." && exit 1
fi

echo "▶ 1/3 Linking to the dealer-recon Supabase project ($REF)"
npx -y supabase@3.4.0 link --project-ref "$REF"

echo "▶ 2/3 Creating the tables and security rules"
npx -y supabase@3.4.0 db push --remote

echo "▶ 3/3 Deploying the VIN lookup and the damage scan"
npx -y supabase@3.4.0 functions deploy vin-build damage-scan --project-ref "$REF"

echo "✔ Done. Add the MarketCheck key when you have it:"
echo "   npx -y supabase@3.4.0 secrets set MARKETCHECK_API_KEY=your_key --project-ref $REF"
