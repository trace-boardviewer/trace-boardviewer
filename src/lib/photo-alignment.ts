import type { ViewSide } from './types';
import type { Point2 } from './geometry';
import { MIN_THIN_RATIO, pointSetQuality } from './overlay/fit';
import { registerBoardImage, type Correspondence } from './overlay/registration';

export interface PhotoAlignment {
  documentKey: string;
  relativePath?: string;
  /** Zero for images. PDF page numbers are one-based. */
  page: number;
  points: Correspondence[];
}

export interface AlignmentFile {
  version: 1;
  boardKey: string;
  enabled: boolean;
  sides: Partial<Record<ViewSide, PhotoAlignment>>;
}

export function fitPhotoAlignment(points: readonly Correspondence[], side: ViewSide) {
  if (points.length < 3 || (['board', 'image'] as const).some(key =>
    pointSetQuality(points.map(pair => pair[key])).thinRatio < MIN_THIN_RATIO)) return null;
  try {
    return registerBoardImage(points, { model: 'similarity', mirrored: side === 'bottom', leaveOneOut: false });
  } catch {
    return null;
  }
}
