import { createContext } from 'react';
import type { Point2 } from '../lib/geometry';
import type { ViewSide } from '../lib/types';

export interface LinkCamera { point: Point2; zoom: number; page: number }
export interface BoardLinkCamera extends LinkCamera { side: ViewSide }

export interface PhotoLink {
  picking: boolean;
  pickBoard(point: Point2): void;
  pickDocument(point: Point2, page: number): void;
  boardPoints: readonly Point2[];
  documentPoints: readonly Point2[];
  pointPage: number;
  syncKey?: string;
  documentPage(page: number): void;
  boardTarget?: BoardLinkCamera;
  documentTarget?: LinkCamera;
  documentJump?: { page: number };
  boardMoved(camera: BoardLinkCamera): void;
  documentMoved(camera: LinkCamera): void;
}

export const PhotoLinkContext = createContext<PhotoLink | null>(null);

export function drawAlignmentMarkers(ctx: CanvasRenderingContext2D, points: readonly Point2[], project: (point: Point2) => Point2) {
  ctx.save();
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  points.forEach((point, index) => {
    const { x, y } = project(point);
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, 2 * Math.PI);
    ctx.fillStyle = '#075985'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(String(index + 1), x, y);
  });
  ctx.restore();
}
