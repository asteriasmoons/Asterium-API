const model = "@cf/black-forest-labs/flux-2-klein-9b";

export function buildSigilPrompt(
  intention: string,
  shape: "Circle" | "Square",
): string {
  const subject = intention.trim().replace(/\s+/g, " ");
  const prompt = [
    "Create one original magical sigil as elegant black vector-style line art on pure white. The symbol alone, centered with generous margins.",
    "Intention: " + subject + ". Express its meaning through abstract symbolic geometry rather than written words.",
    "Design a distinctive central glyph with a strong axis, balanced symmetry, precise intersections and graceful curves. Integrate a small coherent selection of celestial, elemental or alchemical motifs: crescents, stars, diamonds, circles, arrows, branching forms or arcs, chosen to suit the intention.",
    shape === "Circle"
      ? "Integrate a circular seal with one or two concentric rings connected intentionally to the interior geometry."
      : "Integrate a square seal with aligned corners and intentional connections to the interior geometry.",
    "Use sophisticated ornamental geometry, a clear dominant silhouette, fine secondary details, deliberate spacing and clean continuous black strokes of fine to medium weight. Keep the composition legible and unified.",
    "Square canvas, complete standalone emblem, flat monochrome artwork. No lettering, captions, texture, shading, gradients, scenery, mockups or extra symbols outside the emblem.",
  ].join("\n\n");
  if (prompt.length > 2048)
    throw new SigilGenerationError(400, "Please shorten your intention.");
  return prompt;
}

export class SigilGenerationError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function generateCloudflareSigil(
  intention: string,
  shape: "Circle" | "Square",
) {
  const token = process.env.WORKERS_AI_API_KEY;
  const account = process.env.WORKERS_AI_ACCOUNT_ID;
  if (!token || !account)
    throw new SigilGenerationError(503, "Sigil generation is not configured.");
  const prompt = buildSigilPrompt(intention, shape);
  const form = new FormData();
  form.set("prompt", prompt);
  form.set("width", "1024");
  form.set("height", "1024");
  const response = await fetch(
    "https://api.cloudflare.com/client/v4/accounts/" +
      encodeURIComponent(account) +
      "/ai/run/" +
      model,
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
      },
      body: form,
      signal: AbortSignal.timeout(90000),
    },
  );
  if (!response.ok) {
    const failure = await response.text();
    let codes: number[] = [];
    try {
      codes = (JSON.parse(failure).errors ?? []).map((error: { code: number }) => error.code);
    } catch { /* Non-JSON upstream response. */ }
    console.error("[sigils] Workers AI HTTP", response.status, codes);
    if (codes.includes(8007))
      throw new SigilGenerationError(422, "The image provider rejected this prompt through its content filter.");
    throw new SigilGenerationError(
      response.status === 429 ? 429 : 502,
      "Image generation is currently unavailable. Try again later.",
    );
  }
  const payload = (await response.json()) as {
    result?: { image?: string };
    image?: string;
  };
  const image = payload.result?.image ?? payload.image;
  if (typeof image !== "string" || !image || image.length > 12000000)
    throw new SigilGenerationError(502, "No valid image was returned.");
  return { image, model };
}

const puterModel = "openai/gpt-image-2.5-flare";

async function generatePuterSigil(intention: string, shape: "Circle" | "Square") {
  const token = process.env.PUTER_API_KEY;
  if (!token) throw new SigilGenerationError(503, "Puter image generation is not configured.");
  try {
    const { init } = require("@heyputer/puter.js/src/init.cjs") as {
      init: (token: string) => {
        ai: { txt2img: (prompt: string, options: Record<string, unknown>) => Promise<{ src: string }> };
      };
    };
    const puter = init(token);
    const result = await puter.ai.txt2img(buildSigilPrompt(intention, shape), {
      model: puterModel,
      quality: "medium",
      width: 1024,
      height: 1024,
    });
    const src = result.src;
    let image: string;
    if (typeof src !== "string") throw new Error("Missing image");
    if (/^data:image\/(png|jpeg|webp);base64,/.test(src)) {
      image = src.slice(src.indexOf(",") + 1);
    } else {
      const url = new URL(src);
      if (url.protocol !== "https:") throw new Error("Invalid image URL");
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok || !/^image\/(png|jpeg|webp)/i.test(response.headers.get("content-type") ?? ""))
        throw new Error("Invalid image response");
      image = Buffer.from(await response.arrayBuffer()).toString("base64");
    }
    if (!image || image.length > 12000000) throw new Error("Invalid image size");
    return { image, model: puterModel };
  } catch (error) {
    if (error instanceof SigilGenerationError) throw error;
    const failure = error as { code?: string; errorCode?: string };
    console.error("[sigils] Puter generation failed", failure?.code, failure?.errorCode);
    if (failure?.code === "insufficient_funds")
      throw new SigilGenerationError(402, "The image generation allowance has been exhausted.");
    if (failure?.errorCode === "moderation_flagged")
      throw new SigilGenerationError(422, "The image provider rejected this prompt through its content filter.");
    throw new SigilGenerationError(502, "Puter image generation is currently unavailable.");
  }
}

export async function generateSigil(intention: string, shape: "Circle" | "Square") {
  return process.env.SIGIL_IMAGE_PROVIDER === "cloudflare"
    ? generateCloudflareSigil(intention, shape)
    : generatePuterSigil(intention, shape);
}
