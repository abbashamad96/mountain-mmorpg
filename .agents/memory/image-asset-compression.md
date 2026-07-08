---
name: Image asset compression approach
description: How the game's PNG art assets were batch-compressed to 5-50KB while keeping .png extension and require() paths intact
---

Batch-resized and requantized all gameplay PNG assets (splash art, NPC portraits, materials, tools, map backgrounds, UI decorations) using `sharp` with `.png({ palette: true, colors, compressionLevel: 9, effort: 10 })` plus a per-category max-dimension cap (checked actual on-screen render sizes in components first — most art displays at only 56-196px, so aggressive downscaling to 300-480px source is visually safe even at high pixel density).

**Why:** Original assets were 1024x1024+ full-color PNGs (1.6-1.8MB each, ~415MB total) despite being displayed as small icons/banners in the UI. Kept the `.png` extension (rather than converting to WebP) specifically to avoid having to rewrite every `require("...png")` reference scattered across ~10 component files — that would have been a much larger, riskier refactor for no visual benefit here.

**How to apply:** If more art is added later or needs re-compression, reuse the same per-directory max-dimension + palette-quantization approach; exclude `assets/images/icon.png` and `assets/images/splash-icon.png` (native app icon/splash — Expo/App Store expects a specific fixed-dimension source, so only palette-compress those without resizing) and any unused/legacy files (e.g. an orphaned `tierb.gif` with no code references) from the batch.
