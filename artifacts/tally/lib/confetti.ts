/** Deterministic confetti geometry, independent of animation and storage. */
export function confettiPieces(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('Confetti needs positive, finite screen dimensions.');
  }
  return Array.from({ length: 36 }, (_, i) => ({
    x: ((i * 0.61803398875) % 1) * Math.max(0, width - 12),
    drift: ((i % 9) - 4) * 8,
    startY: -80 - (i % 6) * 50,
    endY: height + 80 + (i % 4) * 30,
    rotation: (i * 37) % 180,
    spin: (i % 2 ? -1 : 1) * (480 + (i % 3) * 120),
    color: i % 5,
    round: i % 4 === 0,
  }));
}
