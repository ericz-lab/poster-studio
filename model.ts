// Space model service helpers (docs/model.md in ai-space).
// Never name a model explicitly: ai-space resolves the model from space.yaml + operator overrides.

export interface AskOptions {
  tag?: string;
  system?: string;
  timeoutMs?: number;
}

export interface GeneratedImage {
  type: string;
  data: string;
}

export interface ImageOptions {
  tag?: string;
  system?: string;
  images?: { data: string }[];
  timeoutMs?: number;
}

export interface ImageResult {
  images: GeneratedImage[];
  text: string;
}

function getSpaceConfig(): { base: string; token: string } {
  const base = process.env.SPACE_API_URL;
  const token = process.env.SPACE_APP_TOKEN;
  if (!base || !token) {
    throw new Error("SPACE_API_URL and SPACE_APP_TOKEN are missing: run the app inside ai-space");
  }
  return { base, token };
}

export async function ask(prompt: string, opts: AskOptions = {}): Promise<string> {
  const { base, token } = getSpaceConfig();
  const res = await fetch(new URL("/api/model/run", base), {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ prompt, ...opts }),
    // Bun's fetch drops a connection idle for 5 minutes; a model call sends nothing until it answers.
    timeout: false,
  });
  let data: { ok?: boolean; text?: string; error?: string };
  try {
    data = (await res.json()) as { ok?: boolean; text?: string; error?: string };
  } catch {
    throw new Error(`model call failed (${res.status})`);
  }
  if (!data.ok || typeof data.text !== "string") {
    throw new Error(data.error ?? `model call failed (${res.status})`);
  }
  return data.text;
}

export async function generateImage(prompt: string, opts: ImageOptions = {}): Promise<ImageResult> {
  const { base, token } = getSpaceConfig();
  const res = await fetch(new URL("/api/model/image", base), {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      prompt,
      tag: opts.tag ?? "poster-art",
      ...(opts.system ? { system: opts.system } : {}),
      ...(opts.images && opts.images.length > 0 ? { images: opts.images } : {}),
      ...(opts.timeoutMs ? { timeoutMs: opts.timeoutMs } : {}),
    }),
    timeout: false,
  });
  let data: { ok?: boolean; text?: string; images?: GeneratedImage[]; error?: string };
  try {
    data = (await res.json()) as { ok?: boolean; text?: string; images?: GeneratedImage[]; error?: string };
  } catch {
    throw new Error(`image generation failed (${res.status})`);
  }
  if (!data.ok || !Array.isArray(data.images) || data.images.length === 0) {
    throw new Error(data.error ?? `image generation failed (${res.status})`);
  }
  return {
    images: data.images,
    text: typeof data.text === "string" ? data.text : "",
  };
}
