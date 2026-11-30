# VIN build data and window stickers (checked Nov 30, 2026)

The missed-features check needs each VIN's factory options and packages. The free NHTSA decode gives year, make,
model, trim and engine only.

| Provider | What it gives | Price | Fit |
| --- | --- | --- | --- |
| MarketCheck NeoVIN | Installed options with codes and MSRP, colors, combined sticker MSRP | $0.08 a call; Free plan 500 calls/month; Basic $299/mo + per-call; Standard $749/mo + per-call | **Beta pick**: self-serve, per-call, one call per car |
| MarketCheck window sticker report | Monroney-format PDF rebuilt from the build record | $1.99 a run (prepaid credits) | For a printable sticker on the car or listing |
| MarketCheck Price | Predicted retail price + comparables | $0.07 a call | Market pricing, later |
| DataOne Software | Option-level decode from OEM build data (confirmed: Toyota, Lexus, Ford, Lincoln, Mazda) | Quote only | Most accurate for those brands; ask for a quote before scaling |
| StickerByVIN | The maker's original sticker as JSON + PDF, says if original or rebuilt | Free availability checks (100/month); paid Starter for full stickers (price not published) | Proof when a seller claims a package |
| VinAudit | Build data API (early access); window sticker API on its roadmap | Not published | Watch |
| Consumer sticker sites (VehiLeaks, windowstickerforvin.com) | One sticker at a time | $4–$7.99 each | Too costly per car; fine for spot checks |

Cost per car at the beta pick: about 8 cents (each VIN kept in `vin_builds`, so never bought twice).

Sources: marketcheck.com/pricing · ai.marketcheck.com/reports/window-sticker · dataonesoftware.com/web-services-vin-decoder-api ·
autodealer.io/best-vin-decoders · freepublicapis.com/stickerbyvin-api · data.vinaudit.com/roadmap · vehileaks.com/window-sticker ·
windowstickerforvin.com
