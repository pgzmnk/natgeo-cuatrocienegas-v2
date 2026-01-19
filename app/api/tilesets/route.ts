import { NextResponse } from "next/server";
import path from "node:path";
import { readFile, writeFile } from "node:fs/promises";

export const runtime = "nodejs";

type ClippingBox = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
};

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normalizeBox(input: ClippingBox): ClippingBox {
  const xMin = clamp01(input.xMin);
  const xMax = clamp01(input.xMax);
  const yMin = clamp01(input.yMin);
  const yMax = clamp01(input.yMax);
  const zMin = clamp01(input.zMin);
  const zMax = clamp01(input.zMax);

  return {
    xMin: Math.min(xMin, xMax),
    xMax: Math.max(xMin, xMax),
    yMin: Math.min(yMin, yMax),
    yMax: Math.max(yMin, yMax),
    zMin: Math.min(zMin, zMax),
    zMax: Math.max(zMin, zMax),
  };
}

function normalizeYawDeg(input: unknown): number | undefined {
  if (typeof input !== "number" || !Number.isFinite(input)) return undefined;
  // Keep it bounded so the JSON stays sane.
  const clamped = Math.max(-180, Math.min(180, input));
  // Round to 2 decimals to avoid noisy diffs.
  return Math.round(clamped * 100) / 100;
}

export async function GET() {
  const filePath = path.join(process.cwd(), "public", "tilesets.json");
  const raw = await readFile(filePath, "utf8");
  return new NextResponse(raw, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function POST(req: Request) {
  // Writing to the repo filesystem is typically only valid in local/dev.
  // If you want to allow production writes in your environment, remove this guard.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { ok: false, error: "Writing tilesets.json is disabled in production." },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => null)) as
    | { id: string; clipBox: ClippingBox; clipYawDeg?: unknown }
    | null;

  if (!body || typeof body.id !== "string" || !body.id) {
    return NextResponse.json(
      { ok: false, error: "Missing tileset id." },
      { status: 400 }
    );
  }

  if (!body.clipBox) {
    return NextResponse.json(
      { ok: false, error: "Missing clipBox." },
      { status: 400 }
    );
  }

  const filePath = path.join(process.cwd(), "public", "tilesets.json");
  const raw = await readFile(filePath, "utf8");

  let tilesets: unknown[];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, error: "tilesets.json is not an array." },
        { status: 500 }
      );
    }

    tilesets = parsed;
    if (!Array.isArray(tilesets)) {
      return NextResponse.json(
        { ok: false, error: "tilesets.json is not an array." },
        { status: 500 }
      );
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to parse tilesets.json." },
      { status: 500 }
    );
  }

  const normalized = normalizeBox(body.clipBox);
  const normalizedYaw = normalizeYawDeg(body.clipYawDeg);
  const idx = tilesets.findIndex((t) => {
    if (!t || typeof t !== "object" || Array.isArray(t)) return false;
    const rec = t as Record<string, unknown>;
    return rec.id === body.id;
  });
  if (idx === -1) {
    return NextResponse.json(
      { ok: false, error: `Tileset not found: ${body.id}` },
      { status: 404 }
    );
  }

  const existing = tilesets[idx];
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) {
    return NextResponse.json(
      { ok: false, error: `Tileset entry is not an object: ${body.id}` },
      { status: 500 }
    );
  }

  tilesets[idx] = {
    ...(existing as Record<string, unknown>),
    clipBox: normalized,
    ...(normalizedYaw !== undefined ? { clipYawDeg: normalizedYaw } : {}),
  };

  await writeFile(filePath, JSON.stringify(tilesets, null, 4) + "\n", "utf8");

  const updated = tilesets[idx];
  const persistedYaw = (() => {
    if (!updated || typeof updated !== "object" || Array.isArray(updated)) return 0;
    const rec = updated as Record<string, unknown>;
    const v = rec.clipYawDeg;
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  })();

  return NextResponse.json({
    ok: true,
    id: body.id,
    clipBox: normalized,
    clipYawDeg: normalizedYaw ?? persistedYaw,
  });
}
