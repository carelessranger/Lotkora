#!/usr/bin/env bash
# Opens Lotkora on your iPhone through the free Expo Go app (no App Store build needed).
#   bash ~/Developer/dealer-recon/scripts/try-on-phone.sh
# Then scan the QR code it shows with the iPhone camera. Works on any Wi-Fi (it uses a tunnel).
set -euo pipefail
cd "$HOME/Developer/dealer-recon"
# Expo sometimes edits these two files on its own; drop those edits so the update can come down.
git checkout -q -- package.json package-lock.json 2>/dev/null || true
git checkout -q main
git pull --ff-only -q
echo "▶ Installing the app's packages (first time takes a minute)"
npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps
echo "▶ Starting Lotkora. Scan the QR code below with your iPhone camera; it opens in Expo Go."
echo "  (Leave this window open while you test. Press Ctrl+C to stop.)"
EXPO_NO_TYPESCRIPT_SETUP=1 npx expo start --tunnel
