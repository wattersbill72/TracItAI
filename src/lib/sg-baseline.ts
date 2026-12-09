/**
 * Expected strokes to hole out, by lie and distance to the hole.
 * APPROXIMATE: recalled PGA Tour averages in the shape of Broadie's published tables, not verified
 * against the source. Review before relying on SG numbers. Distances: yards, except `green` (feet).
 */
export type BaselineLie = 'tee' | 'fairway' | 'rough' | 'sand' | 'recovery' | 'green'

export const SG_BASELINE: Record<BaselineLie, [distance: number, expected: number][]> = {
  tee: [
    [100, 2.92], [120, 2.99], [140, 3.06], [160, 3.13], [180, 3.2], [200, 3.27], [220, 3.35], [240, 3.43],
    [260, 3.52], [280, 3.61], [300, 3.71], [350, 3.86], [400, 3.99], [450, 4.17], [500, 4.41], [550, 4.64], [600, 4.84],
  ],
  fairway: [
    [5, 2.1], [10, 2.18], [20, 2.4], [30, 2.52], [40, 2.6], [50, 2.66], [60, 2.7], [80, 2.75], [100, 2.8],
    [120, 2.85], [140, 2.91], [160, 2.98], [180, 3.08], [200, 3.19], [220, 3.32], [240, 3.45], [260, 3.55],
    [280, 3.65], [300, 3.71], [350, 3.87], [400, 4.05],
  ],
  rough: [
    [5, 2.25], [10, 2.36], [20, 2.59], [30, 2.7], [40, 2.78], [60, 2.91], [80, 2.96], [100, 3.02], [120, 3.08],
    [140, 3.15], [160, 3.23], [180, 3.31], [200, 3.42], [220, 3.53], [240, 3.64], [260, 3.74], [280, 3.83], [300, 3.9], [400, 4.2],
  ],
  sand: [
    [5, 2.3], [10, 2.43], [20, 2.53], [30, 2.66], [40, 2.82], [60, 3.15], [80, 3.24], [100, 3.23], [120, 3.21],
    [140, 3.22], [160, 3.28], [180, 3.4], [200, 3.55], [250, 3.8],
  ],
  // Estimated (no published recovery table to hand): roughly rough + 0.4.
  recovery: [
    [10, 2.8], [20, 3.0], [40, 3.18], [60, 3.31], [100, 3.42], [140, 3.55], [180, 3.71], [220, 3.93], [300, 4.3],
  ],
  // Feet.
  green: [
    [1, 1.0], [2, 1.01], [3, 1.04], [4, 1.13], [5, 1.23], [6, 1.34], [7, 1.42], [8, 1.5], [9, 1.56], [10, 1.61],
    [15, 1.78], [20, 1.87], [25, 1.93], [30, 1.98], [40, 2.06], [50, 2.14], [60, 2.21], [90, 2.4],
  ],
}

/** Rows for the sg_baseline DB table (admin visibility). Green is stored as lie `green_ft`. */
export function baselineRows(): { lie: string; distance: number; expectedStrokes: number }[] {
  return (Object.entries(SG_BASELINE) as [BaselineLie, [number, number][]][]).flatMap(([lie, pts]) =>
    pts.map(([distance, expectedStrokes]) => ({ lie: lie === 'green' ? 'green_ft' : lie, distance, expectedStrokes })),
  )
}
