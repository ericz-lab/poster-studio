// Poster Studio server: serves the bundled page and studio API on loopback only.
// Bun built-ins only, no node_modules: `space app build` packs these files as they are.
import page from "./public/index.html";
import { PosterStore } from "./src/store.ts";
import { createApiHandler } from "./src/app.ts";

const port = Number(process.env.PORT) || 8710;
const store = new PosterStore();
const handleApi = createApiHandler(store);

const server = Bun.serve({
  hostname: "127.0.0.1",
  port,
  // Bun closes a request idle for 10 s by default; AI copy or artwork generation can take longer.
  idleTimeout: 255,
  // Keep development off so Bun does not open a hot-reload socket that blocks idle shutdown/upgrades.
  development: false,
  routes: {
    "/": page,
    "/healthz": () => new Response("ok"),
  },
  async fetch(req) {
    const apiRes = await handleApi(req);
    if (apiRes) return apiRes;
    return Response.json({ ok: false, error: "Not found" }, { status: 404 });
  },
});

const shutdown = () => {
  try {
    server.stop(true);
    store.close();
  } finally {
    process.exit(0);
  }
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log(`poster-studio listening on http://127.0.0.1:${port}`);
