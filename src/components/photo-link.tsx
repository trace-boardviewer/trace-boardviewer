import { createContext } from 'react';
import type { Point2 } from '../lib/geometry';
import { mapBoardToImage, mapImageToBoard, type Registration } from '../lib/overlay/registration';
import type { ViewSide } from '../lib/types';

export interface LinkCamera { point: Point2; zoom: number; page: number }
export interface BoardLinkCamera extends LinkCamera { side: ViewSide }

type CursorPane = 'board' | 'document';
interface LinkedCursor { source: CursorPane; point: Point2 }

export function createLinkedCursor(registration: Registration) {
  let cursor: LinkedCursor | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => cursor,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    move(source: CursorPane, position: Point2 | null) {
      if (!position && cursor?.source !== source) return;
      const point = position && (source === 'board'
        ? mapBoardToImage(registration, position) : mapImageToBoard(registration, position));
      cursor = point ? { source, point } : null;
      listeners.forEach(listener => listener());
    },
  };
}

export interface PhotoLink {
  cursor?: ReturnType<typeof createLinkedCursor>;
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

export function drawLinkedCursor(ctx: CanvasRenderingContext2D, { x, y }: Point2) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y);
  ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10);
  ctx.strokeStyle = '#08202a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#7de8ff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
