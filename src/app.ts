import { PosterStore, mimeForFilename } from "./store.ts";
import {
  BG_STYLES,
  FORMATS,
  PALETTES,
  TEMPLATES,
  FORMAT_MAP,
  cleanMediaName,
  type FormatId,
  type PosterInput,
} from "./schema.ts";
import {
  COPY_SYSTEM_PROMPT,
  buildArtPrompt,
  buildCopyPrompt,
  parseCopyResponse,
} from "./ai.ts";
import { renderPosterSvg } from "./renderer.ts";
import { ask, generateImage, type AskOptions, type ImageOptions, type ImageResult } from "../model.ts";

export interface AiDeps {
  ask: (prompt: string, opts?: AskOptions) => Promise<string>;
  generateImage: (prompt: string, opts?: ImageOptions) => Promise<ImageResult>;
}

const DEFAULT_AI: AiDeps = { ask, generateImage };

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function decodeBase64Data(input: string): Uint8Array {
  const cleaned = input.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
  return new Uint8Array(Buffer.from(cleaned, "base64"));
}

async function readJsonBody<T>(req: Request): Promise<T | null> {
  try {
    const parsed = await req.json();
    return parsed && typeof parsed === "object" ? (parsed as T) : null;
  } catch {
    return null;
  }
}

export function createApiHandler(store: PosterStore, ai: AiDeps = DEFAULT_AI) {
  return async function handleApi(req: Request): Promise<Response | null> {
    const url = new URL(req.url);
    const pathname = url.pathname;
    const method = req.method.toUpperCase();

    if (pathname === "/healthz" && method === "GET") {
      return new Response("ok", { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
    }

    if (pathname === "/api/widget" && method === "GET") {
      return json(store.getWidgetPayload());
    }

    if (pathname === "/api/meta" && method === "GET") {
      return json({
        ok: true,
        formats: FORMATS,
        templates: TEMPLATES,
        palettes: PALETTES,
        bgStyles: BG_STYLES,
      });
    }

    // Posters collection
    if (pathname === "/api/posters" && method === "GET") {
      const limitParam = Number(url.searchParams.get("limit") || "50");
      const posters = store.listPosters(Number.isFinite(limitParam) ? limitParam : 50);
      return json({ ok: true, posters });
    }

    if (pathname === "/api/posters" && method === "POST") {
      const body = await readJsonBody<PosterInput>(req);
      if (!body) return json({ ok: false, error: "Invalid JSON body" }, 400);
      const poster = store.createPoster(body);
      return json({ ok: true, poster }, 201);
    }

    // Poster SVG: /api/posters/:id/svg
    const svgMatch = pathname.match(/^\/api\/posters\/([^/]+)\/svg$/);
    if (svgMatch && method === "GET") {
      const id = decodeURIComponent(svgMatch[1]!);
      const poster = store.getPoster(id);
      if (!poster) return json({ ok: false, error: "Poster not found" }, 404);
      const inline = url.searchParams.get("inline") === "1";
      const svg = renderPosterSvg(poster, {
        resolveMedia: (name) => {
          if (!name) return "";
          if (inline) {
            const embedded = store.readMediaBase64(name);
            if (embedded) return embedded.dataUri;
          }
          return `api/media/${encodeURIComponent(name)}`;
        },
      });
      const headers: Record<string, string> = {
        "content-type": "image/svg+xml; charset=utf-8",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; img-src 'self' data:;",
      };
      if (url.searchParams.get("download") === "1") {
        const safeFile = (poster.title || poster.id).replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, "-").slice(0, 48) || "poster";
        headers["content-disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(`${safeFile}.svg`)}`;
      }
      return new Response(svg, { status: 200, headers });
    }

    // Duplicate poster: /api/posters/:id/duplicate
    const dupMatch = pathname.match(/^\/api\/posters\/([^/]+)\/duplicate$/);
    if (dupMatch && method === "POST") {
      const id = decodeURIComponent(dupMatch[1]!);
      const poster = store.duplicatePoster(id);
      if (!poster) return json({ ok: false, error: "Poster not found" }, 404);
      return json({ ok: true, poster }, 201);
    }

    // Single poster CRUD: /api/posters/:id
    const posterMatch = pathname.match(/^\/api\/posters\/([^/]+)$/);
    if (posterMatch) {
      const id = decodeURIComponent(posterMatch[1]!);
      if (method === "GET") {
        const poster = store.getPoster(id);
        if (!poster) return json({ ok: false, error: "Poster not found" }, 404);
        return json({ ok: true, poster });
      }
      if (method === "PATCH" || method === "PUT") {
        const body = await readJsonBody<PosterInput>(req);
        if (!body) return json({ ok: false, error: "Invalid JSON body" }, 400);
        const poster = store.updatePoster(id, body);
        if (!poster) return json({ ok: false, error: "Poster not found" }, 404);
        return json({ ok: true, poster });
      }
      if (method === "DELETE") {
        const deleted = store.deletePoster(id);
        if (!deleted) return json({ ok: false, error: "Poster not found" }, 404);
        return json({ ok: true });
      }
    }

    // Media upload: POST /api/media
    if (pathname === "/api/media" && method === "POST") {
      try {
        const contentType = req.headers.get("content-type") ?? "";
        let bytes: Uint8Array;
        let prefix = "upload";

        if (contentType.includes("multipart/form-data")) {
          const form = await req.formData();
          const file = form.get("file");
          const kind = form.get("kind");
          if (typeof kind === "string" && kind.trim()) prefix = kind.trim();
          if (!(file instanceof File)) {
            return json({ ok: false, error: "Missing file field" }, 400);
          }
          bytes = new Uint8Array(await file.arrayBuffer());
        } else {
          const body = await readJsonBody<{ data?: string; kind?: string }>(req);
          if (!body || typeof body.data !== "string" || !body.data.trim()) {
            return json({ ok: false, error: "Missing image data" }, 400);
          }
          if (typeof body.kind === "string" && body.kind.trim()) prefix = body.kind.trim();
          bytes = decodeBase64Data(body.data);
        }

        const info = store.saveMedia(bytes, prefix);
        return json(
          {
            ok: true,
            media: {
              ...info,
              url: `api/media/${encodeURIComponent(info.name)}`,
            },
          },
          201,
        );
      } catch (e) {
        return json({ ok: false, error: String((e as Error).message ?? e) }, 400);
      }
    }

    // Media serve: GET /api/media/:name
    const mediaMatch = pathname.match(/^\/api\/media\/([^/]+)$/);
    if (mediaMatch && method === "GET") {
      const name = decodeURIComponent(mediaMatch[1]!);
      const fullPath = store.getMediaPath(name);
      if (!fullPath) return json({ ok: false, error: "Media not found" }, 404);
      const mime = mimeForFilename(name);
      const headers: Record<string, string> = {
        "content-type": mime,
        "x-content-type-options": "nosniff",
        "cache-control": "public, max-age=31536000, immutable",
      };
      if (mime === "image/svg+xml") {
        headers["content-security-policy"] = "default-src 'none'";
      }
      return new Response(Bun.file(fullPath), { status: 200, headers });
    }

    // AI Copy & Art Director: POST /api/ai/copy
    if (pathname === "/api/ai/copy" && method === "POST") {
      const body = await readJsonBody<{ brief?: string; format?: string }>(req);
      const brief = typeof body?.brief === "string" ? body.brief.trim() : "";
      if (!brief) return json({ ok: false, error: "Please enter a brief before generating copy." }, 400);
      const format: FormatId = FORMAT_MAP.has(body?.format as FormatId) ? (body!.format as FormatId) : "xhs";
      try {
        const raw = await ai.ask(buildCopyPrompt(brief, format), {
          tag: "copy",
          system: COPY_SYSTEM_PROMPT,
        });
        const copy = parseCopyResponse(raw, brief, format);
        return json({ ok: true, copy });
      } catch (e) {
        const msg = String((e as Error).message ?? e);
        return json({ ok: false, error: msg }, 502);
      }
    }

    // AI Background / Visual Artwork: POST /api/ai/art
    if (pathname === "/api/ai/art" && method === "POST") {
      const body = await readJsonBody<{
        prompt?: string;
        format?: string;
        referenceMedia?: string;
        referenceData?: string;
      }>(req);
      const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt) return json({ ok: false, error: "Please provide an artwork prompt." }, 400);
      const format: FormatId = FORMAT_MAP.has(body?.format as FormatId) ? (body!.format as FormatId) : "xhs";

      const images: { data: string }[] = [];
      if (typeof body?.referenceData === "string" && body.referenceData.trim()) {
        images.push({ data: body.referenceData.trim() });
      } else if (typeof body?.referenceMedia === "string" && body.referenceMedia.trim()) {
        const safeRef = cleanMediaName(body.referenceMedia);
        const refData = safeRef ? store.readMediaBase64(safeRef) : null;
        if (refData) images.push({ data: refData.dataUri });
      }

      try {
        const result = await ai.generateImage(buildArtPrompt(prompt, format), {
          tag: "poster-art",
          ...(images.length > 0 ? { images } : {}),
        });
        const first = result.images[0];
        if (!first?.data) {
          return json({ ok: false, error: "Image model returned no image data." }, 502);
        }
        const bytes = decodeBase64Data(first.data);
        const info = store.saveMedia(bytes, "art");
        return json({
          ok: true,
          media: {
            ...info,
            url: `api/media/${encodeURIComponent(info.name)}`,
          },
          text: result.text,
        });
      } catch (e) {
        const rawMsg = String((e as Error).message ?? e);
        const friendly = /no image|cannot draw|400|unknown runtime|missing/i.test(rawMsg)
          ? `Image generation unavailable: ${rawMsg}. Configure a picture model in Settings -> Models / Gateway or upload a local background photo.`
          : rawMsg;
        return json({ ok: false, error: friendly }, 502);
      }
    }

    return null;
  };
}
