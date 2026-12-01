#!/usr/bin/env bash
# Opens Lotkora on your iPhone through the free Expo Go app (no App Store build needed).
#   bash ~/Developer/dealer-recon/scripts/try-on-phone.sh
# Then scan the QR code it shows with the iPhone camera. Phone and Mac on the same Wi-Fi.
set -euo pipefail
cd "$HOME/Developer/dealer-recon"
git checkout -q main
git pull --ff-only -q
echo "▶ Installing the app's packages (first time takes a minute)"
npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps
echo "▶ Starting Lotkora. Scan the QR code below with your iPhone camera; it opens in Expo Go."
echo "  (Leave this window open while you test. Press Ctrl+C to stop.)"
npx expo start
