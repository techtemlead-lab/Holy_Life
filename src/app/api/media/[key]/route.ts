import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const PUBLIC_RASTER_MIME_TYPES = new Set(["image/avif", "image/jpeg", "image/png", "image/webp"]);
const PUBLIC_FAVICON_MIME_TYPES = new Set(["image/x-icon", "image/vnd.microsoft.icon"]);

function isAllowedPublicMediaMime(mimeType: string): boolean {
  return PUBLIC_RASTER_MIME_TYPES.has(mimeType) || PUBLIC_FAVICON_MIME_TYPES.has(mimeType);
}

function notFound(): NextResponse {
  return new NextResponse(null, {
    status: 404,
    headers: { "Cache-Control": "public, max-age=60" },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<NextResponse> {
  const { key } = await params;
  const asset = await db.storedMediaAsset.findUnique({
    where: { key },
    select: {
      data: true,
      mimeType: true,
      fileName: true,
      fileSize: true,
      sha256: true,
      isPublic: true,
    },
  });

  if (!asset?.isPublic || !isAllowedPublicMediaMime(asset.mimeType)) return notFound();

  const etag = `"${asset.sha256}"`;
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch.split(",").map((v) => v.trim()).includes(etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: etag,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const bytes = Uint8Array.from(asset.data);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `inline; filename="${asset.fileName.replace(/["\r\n]/g, "_")}"`,
      "Content-Length": String(asset.fileSize),
      "Content-Type": asset.mimeType,
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
