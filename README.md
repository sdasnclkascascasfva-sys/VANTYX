# VANTYX Desktop v0.4.1 — Pointercrate integrated

VANTYX uses the **public Pointercrate Demonlist as its base** (demons, original positions, creators, verifiers, videos, requirements, records, ranked players, nations) and adds its own admin tools, rating, community verification and profiles on top. Nothing is invented and no sample list ships with the app.

## Quick start
```bash
npm install
npm run dev          # Electron window; on first launch it imports the real Pointercrate data automatically
```
First import takes a few minutes (sequential, throttled requests; retries on 429/5xx). To pre-download from a terminal, or to bundle a snapshot into installers:
```bash
npm run sync:pointercrate     # writes data/pointercrate-snapshot.json
npm run build                 # installers include data/pointercrate-snapshot.json if it exists
npm test                      # backend (mock API) + merge tests
```

## Two separate layers
| Layer | File / tables | Written by | Notes |
|---|---|---|---|
| **Source (Pointercrate)** | `pointercrate-snapshot.json` / `pc_*` | sync only | Read-only, tagged `source: "pointercrate"`. Replaced atomically; previous copy kept as `.prev.json`. |
| **VANTYX** | `vantyx-state.json` / `vx_*` | admins and players | Moves (operation log), ratings, hidden flags, custom demons, submissions, votes, applications, roles, theme, audit log. |

**Sync never overwrites VANTYX changes.** The effective list is `Pointercrate order + replay of VANTYX moves`. After a sync, upstream additions/removals/reorders flow in, your moves are re-applied on top, and any move targeting a demon that left the list is reported as *orphaned* (kept in the log, never silently dropped). A failed sync keeps the previous snapshot. The Sync tab in Administration shows what changed upstream.

## What comes from where
- Imported from Pointercrate: demon name, position, requirement %, video, level id, publisher, verifier, creators, approved records; player rank, score, nationality/subdivision; nation ranking. Sections (Main/Extended/Legacy) come from Pointercrate's `list_information` sizes.
- **Not provided by the Pointercrate API, so not shown as data:** per-demon list points and a difficulty label. They are left empty rather than guessed. Player *scores* are Pointercrate's own and are not recalculated when you reorder the VANTYX list.
- Player progress detail is fetched live per player (Stats viewer); region rankings are computed from the subdivision Pointercrate lists per player.

## Features added on top
Admin panel (private passphrase, checked in Electron's main process) · move any demon to any position · add Unrated demons at Top 1 or anywhere · rating system (Rated/Unrated/Pending + tier) · admin applications with document upload · record/progress submission · community voting (quorum + threshold, no self-votes, one vote per profile, admin has the final say) · leaderboard · international / country / region rankings · player profiles and Stats viewer · themes and accent colors · installable desktop app.

## Honest limits
- Desktop mode keeps **one local profile and one local admin passphrase**. That protects the panel from casual use but not from someone with file access, and one device cannot gather real multi-user votes. Real multi-user voting and roles need the Supabase backend: `supabase/schema.sql` now contains `pc_*` and `vx_*` tables with RLS, but the app is not yet wired to read them (next milestone).
- Please be a good API citizen: syncs are throttled; do not run them in a loop. Credit Pointercrate (pointercrate.com) as the source of the base data, and check their terms before publishing a public service built on it.
- Never ship a Supabase service-role key in the desktop app.


## Requirements

- Node.js 20+, npm; Windows, macOS or Linux
- Build installers on the target OS (`npm run build` → `release/`)


## Windows installer
For a Windows x64 installer, install Node.js LTS (20+) on the build computer, extract
the project ZIP, then double-click `CREAR-INSTALADOR.bat`. It runs the build and creates
`release/VANTYX-Setup-0.4.1.exe`. End users only run that EXE; they do not need Node.js.
See `INSTRUCCIONES-PARA-CREAR-EXE.md`.

The NSIS installer creates Desktop and Start Menu shortcuts, allows choosing an install
folder, and offers to launch VANTYX when setup finishes. It preserves user data on uninstall.


## Actualizaciones automáticas de VANTYX (v0.4.1)

La aplicación usa `electron-updater` con GitHub Releases. Antes de generar y distribuir instaladores, configura en `package.json` el bloque `build.publish`: sustituye `CONFIGURAR_USUARIO_GITHUB` por el propietario real del repositorio público y confirma que el repositorio se llame `VANTYX` (o cambia `repo` para que coincida). No publiques el instalador mientras esos valores sean marcadores.

Publica cada versión con una etiqueta Git `vX.Y.Z` y sube los artefactos generados por electron-builder, incluyendo `latest.yml`, el instalador `.exe` y su archivo `.blockmap`. El actualizador busca una versión al iniciar (tras unos segundos), vuelve a comprobar cada seis horas y también permite una comprobación manual desde el botón de flecha circular de la barra superior. Descarga en segundo plano y solicita reiniciar para instalar; no elimina el directorio de datos de usuario de VANTYX.

Para una nueva versión, incrementa `version` en `package.json` antes de compilar. Las actualizaciones solo funcionan en instaladores empaquetados y publicados en el repositorio configurado; en modo desarrollo se desactivan.
