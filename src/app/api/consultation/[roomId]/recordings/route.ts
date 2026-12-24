import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import {
  authorizeConsultationParticipant,
  authorizeConsultationRoom,
} from "@/lib/consultation/access";
import { canViewerDeleteRecording } from "@/lib/consultation/recordings";
import {
  listVisibleAppointmentRecordings,
  saveConsultationRecording,
} from "@/lib/consultation/recordings-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { roomId } = await context.params;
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

  const items = await listVisibleAppointmentRecordings(access.roomId, {
    userId: access.selfUserId,
    role: access.role,
  });

  return NextResponse.json(
    {
      canRecord: access.canRecord,
      recordings: items.map((item) => ({
        ...item,
        canDelete: canViewerDeleteRecording(item, {
          userId: access.selfUserId,
          isSuperAdmin: session.user.isSuperAdmin,
        }),
      })),
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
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

  const { roomId } = await context.params;
  const access = await authorizeConsultationRoom(roomId, session.user);
  if (access.status === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Consultation room not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "FORBIDDEN") {
    return NextResponse.json(
      { error: "Forbidden." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  if (access.status === "NOT_ONLINE" || access.status === "NOT_ACTIVE") {
    return NextResponse.json(
      { error: "Consultation room is not active for recording." },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  }
  if (!access.canRecord) {
    return NextResponse.json(
      { error: "Video call recording is not enabled for this doctor by Super Admin." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Recording video file is required." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const durationRaw = Number(formData?.get("durationSeconds") ?? 0);
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const saved = await saveConsultationRecording({
    appointmentId: access.roomId,
    appointmentCode: access.appointmentCode,
    doctorId: access.doctorId,
    recordedByUserId: access.selfUserId,
    recordedByName: access.selfName,
    recordedByRole: access.role,
    rawMimeType: file.type || "video/webm",
    bytes,
    durationSeconds: Number.isFinite(durationRaw) ? durationRaw : 0,
  });

  if (!saved.ok) {
    return NextResponse.json(
      { error: saved.error },
      { status: saved.status, headers: NO_STORE_HEADERS },
    );
  }

  await writeAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    department: "HEALTHCARE",
    targetType: "ConsultationRecording",
    targetId: saved.recording.id,
    metadata: {
      appointmentId: access.roomId,
      appointmentCode: access.appointmentCode,
      visibility: saved.recording.visibility,
      recordedByRole: saved.recording.recordedByRole,
      fileSize: saved.recording.fileSize,
      durationSeconds: saved.recording.durationSeconds,
    },
    ipAddress: clientIp(request),
    userAgent: userAgent(request),
  });

  return NextResponse.json(
    {
      ok: true,
      recording: {
        ...saved.recording,
        canDelete: true,
      },
    },
    { status: 201, headers: NO_STORE_HEADERS },
  );
}
