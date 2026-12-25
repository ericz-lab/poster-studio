# Poster Studio (`poster-studio` / 海报工坊)

An ai-space spec-2 app for designing editorial posters, social covers, and visual cards with AI copywriting, AI background artwork, curated typography presets, and high-DPI PNG/SVG export. This directory is its source; what runs is the installed package built by `space app build poster-studio`.

## Layout

- `space.yaml` - spec-2 app manifest (`version` stays untouched by hand; `space app build` bumps patch versions). Declares `i18n.zh`, `model` tags (`copy`, `poster-art`), `recent` widget (`/api/widget`), `backup`, `offline`, and `launch`.
- `icon.svg` - 64×64 custom vermilion & obsidian editorial poster icon for the panel tile and browser tab.
- `server.ts` - `Bun.serve` loopback server (`127.0.0.1`, `PORT`, `idleTimeout: 255`, `development: false`), mounting `public/index.html`, `/healthz`, and `src/app.ts`.
- `model.ts` - Space model helpers: `ask()` (`POST /api/model/run`) and `generateImage()` (`POST /api/model/image`). Never hardcodes model IDs.
- `src/schema.ts` - 5 canvas formats (`xhs` 1080×1440, `wechat` 1410×600, `video` 1280×720, `poster` 1080×1920, `square` 1080×1080), 6 editorial templates (`swiss`, `magazine`, `glass`, `split`, `ticket`, `quote`), 8 designer palettes + custom accent resolver, and input sanitization.
- `src/store.ts` - `bun:sqlite` persistence (`SPACE_APP_DATA_DIR/poster-studio.db`, fallback `.data/`), safe media storage (`media/` with magic-byte sniffing & path-traversal rejection), first-boot seeding (1 Chinese + 1 English starter poster), and `/api/widget` payload builder.
- `src/ai.ts` - AI Copy & Art Director prompt builder, strict JSON extraction/normalization with language-preserving fallback, and format-aware artwork prompt builder.
- `src/renderer.ts` - Pure deterministic SVG poster renderer (shared by server `/api/posters/:id/svg` and client live preview / standalone SVG export) with CJK+Latin wrapping, procedural editorial backdrops, focal cropping, scrim gradients, brand logo badge, and strict XML escaping.
- `src/app.ts` - HTTP API router (`/healthz`, `/api/meta`, `/api/widget`, `/api/posters*`, `/api/posters/:id/svg`, `/api/media*`, `/api/ai/copy`, `/api/ai/art`).
- `public/index.html`, `public/style.css`, `public/app.ts`, `public/canvas-export.ts` - Full-bleed Expressive Print Shop / Editorial Graphic Atelier studio UI with live SVG canvas stage, full-resolution HTML5 Canvas PNG exporter, bilingual `zh`/`en` dictionary, and `system -> light -> dark` theme switcher.
- `test/` - `bun:test` suites (`store.test.ts`, `ai.test.ts`, `renderer.test.ts`, `server.test.ts`).

## Rules & Verification

- **Bun built-ins only**: `Bun.serve`, `bun:sqlite`, `Bun.file`, `fetch`, `node:fs`, `node:path`. No `node_modules` or external packages.
- **Portable paths**: Use `import.meta.dir`, never `new URL(..., import.meta.url).pathname`.
- **Usage & Fix this**: Keep `/_space/usage.js` and `/_space/feedback.js` in `public/index.html`.
- **Models**: Call models only through `model.ts` with purpose tags (`copy`, `poster-art`). Never name a model in code.
- **Timeouts**: Keep `idleTimeout: 255` in `server.ts` and `timeout: false` in `model.ts`.
- **Three Page Rules**: Full-bleed edge-to-edge layout; complete `zh` & `en` dictionaries in `public/app.ts` (including `aria-label`, `title`, placeholders) with `中 / EN` toggle; `system -> light -> dark` theme toggle with `<head>` pre-paint script and dark CSS tokens written twice (`@media` and `[data-theme="dark"]`); responsive at `1440px` and `375px` with zero horizontal overflow.
- **System bar.** Inside ai-space the page's header folds away and the panel's one bar stands over it.
  Every control in the header the person needs carries `data-space-item` (`="main"` for the main
  action, `="back"` for the way out of what is open), or it cannot be reached there; the logo, the name,
  中 / EN and the theme button do not. Keep the `bar.js` line in `<head>` and the `space-bar` listener in
  `app.ts` (docs/app-spec.md#the-system-bar in ai-space).
- **No fixed hosts**: Relative URLs in `public/`, `SPACE_API_URL` on the server.
- **Checks**: Run `bun test` before building with `space app build poster-studio`.
