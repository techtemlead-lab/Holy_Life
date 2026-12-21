export const MAX_FREE_COURSE_AUTO_PREVIEWS = 2;

export type CoursePreviewCandidate = {
  id: string;
  isPublished: boolean;
  isPreview: boolean;
  videoUrl: string | null;
};

/**
 * Resolves which lessons are playable without enrolling or paying.
 * - Admin-marked `isPreview: true` published lessons are always previewable (both paid & free courses).
 * - If a FREE course (price === 0) has no explicit preview lessons marked yet, automatically expose
 *   up to the first 2 published video lessons (or first 2 published lessons if none have videos).
 * - Paid courses with zero explicit previews expose zero lessons without enrollment & payment.
 */
export function resolveCoursePreviewLessonIds(input: {
  coursePrice: number;
  lessons: readonly CoursePreviewCandidate[];
}): Set<string> {
  const published = input.lessons.filter((lesson) => lesson.isPublished);
  const explicitPreviews = published.filter((lesson) => lesson.isPreview);

  if (explicitPreviews.length > 0) {
    return new Set(explicitPreviews.map((lesson) => lesson.id));
  }

  if (Number(input.coursePrice) === 0) {
    const withVideo = published.filter((lesson) => Boolean(lesson.videoUrl && lesson.videoUrl.trim()));
    const fallbackPool = withVideo.length > 0 ? withVideo : published;
    return new Set(fallbackPool.slice(0, MAX_FREE_COURSE_AUTO_PREVIEWS).map((lesson) => lesson.id));
  }

  return new Set();
}
