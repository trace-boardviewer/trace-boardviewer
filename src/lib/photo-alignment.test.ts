import { describe, expect, it } from 'vitest';
import { mapBoardToImage, mapImageToBoard } from './overlay/registration';
import { fitPhotoAlignment } from './photo-alignment';

describe('split view registration', () => {
  const landmarks = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 15 }, { x: 16, y: 12 }];

  it.each(['top', 'bottom'] as const)('maps four pairs in both directions on the %s side', side => {
    const direction = side === 'top' ? 1 : -1;
    const pairs = landmarks.map(board => ({ board, image: { x: 100 + direction * 5 * board.x, y: 200 - 5 * board.y } }));
    const fit = fitPhotoAlignment(pairs, side)!;
    expect(fit.linear.pixelsPerMm).toBeCloseTo(5);
    const projected = mapBoardToImage(fit, { x: 6, y: 4 })!;
    expect(projected.x).toBeCloseTo(100 + direction * 30);
    expect(projected.y).toBeCloseTo(180);
    const back = mapImageToBoard(fit, projected)!;
    expect(back.x).toBeCloseTo(6);
    expect(back.y).toBeCloseTo(4);
  });

  it('requires three pairs spread over both planes', () => {
    const line = landmarks.map(({ x, y }, i) => ({ board: { x, y }, image: { x: i, y: i } }));
    expect(fitPhotoAlignment(line.slice(0, 2), 'top')).toBeNull();
    expect(fitPhotoAlignment(line, 'top')).toBeNull();
  });
});
