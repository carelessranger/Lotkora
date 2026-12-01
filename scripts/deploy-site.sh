#!/usr/bin/env bash
# Puts lotkora.com live on Cloudflare (static pages only). Needs lotkora.com in your Cloudflare account.
# Run: bash ~/Developer/dealer-recon/scripts/deploy-site.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only -q || true
cd site
npx -y wrangler@4 deploy
echo "✔ lotkora.com is updated."
