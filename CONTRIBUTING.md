# Contributing to Idle Transit

Thanks for helping build **Idle Transit**! Like *Mindustry*, this project is open source under **GPL-3.0** and built around community ideas, bug reports, and (soon) player-designed maps.

## Ways to Contribute

- **Report bugs:** Use the [Bug Report](https://github.com/julianbrasse/idle_transit_game/issues/new?template=bug_report.yml) issue form. Attach your exported save `.json` if it helps reproduce a simulation or economy issue.
- **Suggest features & balance tweaks:** Start a [GitHub Discussion](https://github.com/julianbrasse/idle_transit_game/discussions) or open a [Feature Request](https://github.com/julianbrasse/idle_transit_game/issues/new?template=feature_request.yml).
- **Share custom map ideas:** Use the [Custom Map](https://github.com/julianbrasse/idle_transit_game/issues/new?template=custom_map.yml) template or post in Discussions.
- **Submit Pull Requests:** Fork the repo, create a focused branch, and open a PR against `main`.

## Non-Negotiable Project Rules

1. **Zero dark patterns:** Never add ads, telemetry/analytics SDKs, IAP hooks, premium currencies, or pay-to-skip wait timers.
2. **100% offline-first:** Do not depend on external CDNs, fonts, or runtime API calls.
3. **UI consistency:** Use the shared component kit (`src/ui/kit/`) and `TRANSIT_COLORS` palette. No emojis in in-game UI strings, and no Material You / default M3 chrome.
4. **PixiJS v8 WebGL safety:** Avoid `Graphics.arc()` inside `WorldStage.ts` — use pure `moveTo`/`lineTo` polylines for reliable rendering on mobile WebGL drivers.
5. **Save safety:** Keep save migrations backwards-compatible when changing `schemaVersion` in `src/sim/storage.ts`.

## Development Checks

Before opening a PR, please run:

```bash
npm run typecheck
npm test
npm run build
```

For UI or map rendering changes, include before/after screenshots (both desktop `1280×800` and mobile `390×844` if applicable).

## License Agreement

By contributing code, assets, or documentation, you agree that your contributions are licensed under the **GNU General Public License v3.0 (GPL-3.0)** as specified in [`LICENSE`](./LICENSE).
