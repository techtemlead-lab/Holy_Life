import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { authorizeConsultationParticipant } from "@/lib/consultation/access";
import {
  deleteConsultationRecording,
  getConsultationRecordingAsset,
} from "@/lib/consultation/recordings-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ roomId: string; recordingId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { roomId, recordingId } = await context.params;
  const access = await authorizeConsultationParticipant(roomId, session.user);
  if (access.status === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Consultation not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "FORBIDDEN") {
    return NextResponse.json(
      { error: "Forbidden." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const result = await getConsultationRecordingAsset(access.roomId, recordingId, {
    userId: access.selfUserId,
    role: access.role,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE_HEADERS },
    );
  }

  const { asset } = result;
  const totalSize = asset.data.byteLength;
  const contentType = asset.mimeType || "video/webm";
  const download = request.nextUrl.searchParams.get("download") === "1";
  const safeFileName = asset.fileName.replace(/["\r\n]/g, "_");
  const disposition = download
    ? `attachment; filename="${safeFileName}"`
    : `inline; filename="${safeFileName}"`;
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          ...NO_STORE_HEADERS,
          "Content-Range": `bytes */${totalSize}`,
        },
      });
    }

    const startRaw = match[1];
    const endRaw = match[2];
    const start = startRaw ? Number.parseInt(startRaw, 10) : 0;
    const end = endRaw ? Math.min(Number.parseInt(endRaw, 10), totalSize - 1) : totalSize - 1;

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end < start ||
      start >= totalSize
    ) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          ...NO_STORE_HEADERS,
          "Content-Range": `bytes */${totalSize}`,
        },
      });
    }

    const slice = Uint8Array.from(asset.data.subarray(start, end + 1));
    return new NextResponse(slice, {
      status: 206,
      headers: {
        ...NO_STORE_HEADERS,
        "Accept-Ranges": "bytes",
        "Content-Disposition": disposition,
        "Content-Length": String(slice.byteLength),
        "Content-Range": `bytes ${start}-${end}/${totalSize}`,
        "Content-Type": contentType,
      },
    });
  }

  const fullBytes = Uint8Array.from(asset.data);
  return new NextResponse(fullBytes, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Accept-Ranges": "bytes",
      "Content-Disposition": disposition,
      "Content-Length": String(fullBytes.byteLength),
      "Content-Type": contentType,
    },
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ roomId: string; recordingId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
  } catch {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { roomId, recordingId } = await context.params;
  const access = await authorizeConsultationParticipant(roomId, session.user);
  if (access.status === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Consultation not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "FORBIDDEN") {
    return NextResponse.json(
      { error: "Forbidden." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const result = await deleteConsultationRecording(access.roomId, recordingId, {
    userId: access.selfUserId,
    role: access.role,
    isSuperAdmin: session.user.isSuperAdmin,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE_HEADERS },
    );
  }

  await writeAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    department: "HEALTHCARE",
    targetType: "ConsultationRecording",
    targetId: recordingId,
    metadata: {
      appointmentId: access.roomId,
      visibility: result.deleted.visibility,
      recordedByRole: result.deleted.recordedByRole,
    },
    ipAddress: clientIp(request),
    userAgent: userAgent(request),
  });

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
