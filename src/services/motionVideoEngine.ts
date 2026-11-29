import {
  KenBurnsDirection,
  ListingPhoto,
  MotionSlide,
  MotionVideoProject,
  VideoAspectRatio,
  VideoMusicMood,
} from '../types/models';

const MOTION_CYCLE: KenBurnsDirection[] = ['zoomIn', 'panRight', 'zoomOut', 'panLeft'];

export function buildMotionVideoProject(
  listingId: string,
  photos: ListingPhoto[],
  options?: {
    aspectRatio?: VideoAspectRatio;
    musicMood?: VideoMusicMood;
    slideDurationSeconds?: number;
    showAddressIntro?: boolean;
    showAgentOutro?: boolean;
  }
): MotionVideoProject {
  const duration = options?.slideDurationSeconds ?? 3.5;
  const slides: MotionSlide[] = photos.map((photo, index) => ({
    photoId: photo.id,
    uri: photo.uri,
    caption: photo.roomTag,
    durationSeconds: duration,
    motion: MOTION_CYCLE[index % MOTION_CYCLE.length],
  }));

  return {
    listingId,
    aspectRatio: options?.aspectRatio ?? '9:16',
    musicMood: options?.musicMood ?? 'modernAcoustic',
    slideDurationSeconds: duration,
    showAddressIntro: options?.showAddressIntro ?? true,
    showAgentOutro: options?.showAgentOutro ?? true,
    slides,
  };
}

export function calculateTotalReelDurationSeconds(project: MotionVideoProject): number {
  const slidesTotal = project.slides.reduce((acc, s) => acc + s.durationSeconds, 0);
  const intro = project.showAddressIntro ? 2.0 : 0;
  const outro = project.showAgentOutro ? 2.5 : 0;
  return Number((slidesTotal + intro + outro).toFixed(1));
}

export function getKenBurnsKeyframes(direction: KenBurnsDirection) {
  switch (direction) {
    case 'zoomIn': return { startScale: 1.0, endScale: 1.14, startTranslateX: 0, endTranslateX: 0 };
    case 'zoomOut': return { startScale: 1.14, endScale: 1.0, startTranslateX: 0, endTranslateX: 0 };
    case 'panRight': return { startScale: 1.12, endScale: 1.12, startTranslateX: -18, endTranslateX: 18 };
    case 'panLeft': return { startScale: 1.12, endScale: 1.12, startTranslateX: 18, endTranslateX: -18 };
  }
}

export function getAspectDimensions(ratio: VideoAspectRatio): { width: number; height: number; label: string } {
  switch (ratio) {
    case '9:16': return { width: 1080, height: 1920, label: 'Reels / TikTok (9:16)' };
    case '16:9': return { width: 1920, height: 1080, label: 'MLS / YouTube (16:9)' };
    case '1:1': return { width: 1080, height: 1080, label: 'Instagram Feed (1:1)' };
  }
}

export function serializeReelManifestJSON(project: MotionVideoProject, propertyAddress: string, agentName: string): string {
  const dims = getAspectDimensions(project.aspectRatio);
  return JSON.stringify(
    {
      generator: 'VistaSnap Motion Engine',
      propertyAddress,
      agentName,
      outputResolution: `${dims.width}x${dims.height}`,
      aspectRatio: project.aspectRatio,
      musicMood: project.musicMood,
      totalDurationSeconds: calculateTotalReelDurationSeconds(project),
      slides: project.slides.map((s, idx) => ({
        order: idx + 1,
        caption: s.caption,
        durationSeconds: s.durationSeconds,
        motion: s.motion,
        keyframes: getKenBurnsKeyframes(s.motion),
      })),
      createdAt: new Date().toISOString(),
    },
    null,
    2
  );
}
