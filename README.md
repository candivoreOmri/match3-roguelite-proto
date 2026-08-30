# Match-3 Roguelite — prototype

Playtest build: https://candivoreomri.github.io/match3-roguelite-proto/ (passphrase-gated — ask Omri).

A standalone roguelite match-3 prototype (draft power-ups between levels). Vanilla JS + React UMD + htm, vendored — **no build step, no npm, no dependencies**.

## Layout

| Path | What it is |
|---|---|
| `src/` | **The source of truth.** `app.js` (game UI + variant logic), `styles.css`, `shared/engine.js` + `shared/powerups.js` (match-3 engine + power-up roster), `vendor/` (React UMD, htm), `index.html` (dev harness). |
| `build.sh` | Bundles `src/` into a single self-contained HTML file, AES-encrypts it behind the playtest passphrase, and writes the result to `docs/index.html`. |
| `docs/index.html` | **Generated file** — the passphrase-gated playtest build that GitHub Pages serves. **Never hand-edit it**; edit `src/`, then regenerate with `build.sh` and commit both together. |

## Regenerating the playtest build

```
M3_PASSPHRASE=<passphrase> sh build.sh
```

The passphrase is intentionally not stored in this repo (it's public) — ask Omri. Merging the regenerated `docs/index.html` to `main` updates the Pages site within ~1 minute.

## Development

Serve the repo with any static file server and open `/src/`:

```
python3 -m http.server 8000
```

Workflow: branch as `<person>/<topic>`, open a PR, merge to `main` — nobody pushes to `main` directly. See `CLAUDE.md` for details.

## Sibling repo

[match3-roguelite-persistent](https://github.com/candivoreOmri/match3-roguelite-persistent) is a fork-variant of this game (one persistent board per run, no levels). `src/shared/` is intentionally identical in both repos — engine fixes should land in both.
