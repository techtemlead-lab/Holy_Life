import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  CourseVideoError,
  extractYoutubeVideoId,
  validateExternalVideoUrl,
  validateUploadedVideoFile,
} from "../src/lib/learning/videos";
import { ROLE_PRESETS } from "../src/lib/rbac/catalog";

function read(path: string): string {
  return fs.readFileSync(path, "utf8");
}

test("extractYoutubeVideoId parses standard, short, embed, shorts, live, and rejects invalid URLs", () => {
  assert.equal(extractYoutubeVideoId("https://www.youtube.com/watch?v=oDgkM7G8ezU"), "oDgkM7G8ezU");
  assert.equal(extractYoutubeVideoId("https://youtu.be/e01GGTKmtpc?t=30"), "e01GGTKmtpc");
  assert.equal(extractYoutubeVideoId("https://www.youtube-nocookie.com/embed/sWbUDq4S6Y8"), "sWbUDq4S6Y8");
  assert.equal(extractYoutubeVideoId("https://m.youtube.com/shorts/1Pou5BB0JHQ"), "1Pou5BB0JHQ");
  assert.equal(extractYoutubeVideoId("https://www.youtube.com/live/ldgl9Bd3lLg"), "ldgl9Bd3lLg");
  assert.equal(extractYoutubeVideoId("https://example.com/video.mp4"), null);
  assert.equal(extractYoutubeVideoId("javascript:alert(1)"), null);
  assert.equal(extractYoutubeVideoId("https://youtube.com/watch?v=short"), null);
});

test("validateUploadedVideoFile checks magic bytes for MP4, WebM, OGG and rejects fake content", async () => {
  const mp4Bytes = new Uint8Array(24);
  mp4Bytes.set([0x00, 0x00, 0x00, 0x18], 0);
  mp4Bytes.set([0x66, 0x74, 0x79, 0x70], 4); // ftyp
  const mp4File = new File([mp4Bytes], "lesson.mp4", { type: "video/mp4" });
  const parsedMp4 = await validateUploadedVideoFile(mp4File);
  assert.ok(parsedMp4);
  assert.equal(parsedMp4.mimeType, "video/mp4");

  const webmBytes = new Uint8Array(24);
  webmBytes.set([0x1a, 0x45, 0xdf, 0xa3], 0);
  const webmFile = new File([webmBytes], "lesson.webm", { type: "video/webm" });
  const parsedWebm = await validateUploadedVideoFile(webmFile);
  assert.ok(parsedWebm);
  assert.equal(parsedWebm.mimeType, "video/webm");

  const oggBytes = new Uint8Array(24);
  oggBytes.set([0x4f, 0x67, 0x67, 0x53], 0); // OggS
  const oggFile = new File([oggBytes], "lesson.ogg", { type: "video/ogg" });
  const parsedOgg = await validateUploadedVideoFile(oggFile);
  assert.ok(parsedOgg);
  assert.equal(parsedOgg.mimeType, "video/ogg");

  const fakeFile = new File([new TextEncoder().encode("not really a video")], "fake.mp4", {
    type: "video/mp4",
  });
  await assert.rejects(() => validateUploadedVideoFile(fakeFile), CourseVideoError);
});

test("validateExternalVideoUrl requires HTTPS or internal stream URL", () => {
  assert.equal(
    validateExternalVideoUrl("https://www.youtube.com/watch?v=oDgkM7G8ezU"),
    "https://www.youtube.com/watch?v=oDgkM7G8ezU",
  );
  assert.equal(
    validateExternalVideoUrl("/api/learning/videos/lesson-123"),
    "/api/learning/videos/lesson-123",
  );
  assert.throws(() => validateExternalVideoUrl("http://insecure.example.com/v.mp4"), CourseVideoError);
  assert.throws(() => validateExternalVideoUrl("javascript:alert(1)"), CourseVideoError);
});

test("DOCTOR role preset grants course management permissions and video API enforces HTTP Range + access", () => {
  const doctorPreset = ROLE_PRESETS.find((r) => r.code === "DOCTOR");
  assert.ok(doctorPreset);
  assert.ok(doctorPreset.patterns.includes("learning.courses.*"));
  assert.ok(doctorPreset.patterns.includes("learning.enrollments.enrollment.view"));
  assert.ok(doctorPreset.patterns.includes("learning.assessments.quiz.manage"));
  assert.ok(doctorPreset.patterns.includes("learning.assessments.assignment.manage"));

  const videoRoute = read("src/app/api/learning/videos/[lessonId]/route.ts");
  assert.match(videoRoute, /getCurrentSession/);
  assert.match(videoRoute, /listAccessibleCourseIdsForUser/);
  assert.match(videoRoute, /status: 206/);
  assert.match(videoRoute, /"Accept-Ranges": "bytes"/);
  assert.match(videoRoute, /"Content-Range":/);
});

test("CourseVideoPlayer masks YouTube chrome, pause/end suggestions, and uses unified custom controls", () => {
  const player = read("src/components/learning/course-video-player.tsx");
  assert.match(player, /controls: 0/);
  assert.match(player, /rel: 0/);
  assert.match(player, /modestbranding: 1/);
  assert.match(player, /iv_load_policy: 3/);
  assert.match(player, /https:\/\/www\.youtube-nocookie\.com/);
  assert.match(player, /pointer-events-none/);
  assert.match(player, /scale-\[1\.08\]/);
  assert.match(player, /Holy Life Player/);
  assert.match(player, /Seek video/);
  assert.match(player, /Playback speed/);
  assert.match(player, /requestFullscreen/);

  const nextCfg = read("next.config.ts");
  assert.match(nextCfg, /https:\/\/www\.youtube\.com/);
  assert.match(nextCfg, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/);
  assert.match(nextCfg, /media-src 'self' blob: https:/);
});
