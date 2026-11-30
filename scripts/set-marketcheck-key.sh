#!/usr/bin/env bash
# Saves the MarketCheck API key as a secret on the Lotkora Supabase project (never in the app or the code).
# Run it, then paste the key when asked. Nothing shows while you paste; press Enter.
set -euo pipefail
REF="grocscaostvlzktfwpcy"
printf 'Paste the MarketCheck API key, then press Enter: '
read -rs KEY
echo
KEY="$(printf '%s' "$KEY" | tr -d '[:space:]')"
if [ -z "$KEY" ]; then echo "✖ No key pasted. Nothing changed."; exit 1; fi
npx -y supabase@3.4.0 secrets set "MARKETCHECK_API_KEY=$KEY" --project-ref "$REF" >/dev/null
echo "✔ MarketCheck key saved on the Lotkora project (ending …${KEY: -4})."
