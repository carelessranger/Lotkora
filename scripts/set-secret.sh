#!/usr/bin/env bash
# Saves a server secret on the Lotkora Supabase project. Paste the value when asked (hidden).
#   bash ~/Developer/dealer-recon/scripts/set-secret.sh ANTHROPIC_API_KEY
set -euo pipefail
NAME="${1:?Which secret? e.g. ANTHROPIC_API_KEY}"
case "$NAME" in ANTHROPIC_API_KEY|MARKETCHECK_API_KEY|LOTKORA_VISION_MODEL) ;; *) echo "✖ Unknown secret $NAME"; exit 1 ;; esac
printf 'Paste the value for %s, then press Enter: ' "$NAME"
read -rs VAL
echo
VAL="$(printf '%s' "$VAL" | tr -d '[:space:]')"
[ -n "$VAL" ] || { echo "✖ Nothing pasted. Nothing changed."; exit 1; }
npx -y supabase@3.4.0 secrets set "$NAME=$VAL" --project-ref grocscaostvlzktfwpcy --yes
echo "✔ $NAME saved on the Lotkora project (ending …${VAL: -4})."
