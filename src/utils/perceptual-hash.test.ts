import { describe, expect, it } from 'vitest';
import { computeDhashFromRgba, DHASH_HEIGHT, DHASH_WIDTH, perceptualHashDistance } from './perceptual-hash.js';

const makeRgba = (pixel: (x: number, y: number) => [number, number, number, number]) => {
  const rgba = Buffer.alloc(DHASH_WIDTH * DHASH_HEIGHT * 4);
  for (let y = 0; y < DHASH_HEIGHT; y++) {
    for (let x = 0; x < DHASH_WIDTH; x++) {
      const offset = (y * DHASH_WIDTH + x) * 4;
      const [r, g, b, a] = pixel(x, y);
      rgba[offset] = r;
      rgba[offset + 1] = g;
      rgba[offset + 2] = b;
      rgba[offset + 3] = a;
    }
  }
  return rgba;
};

describe('computeDhashFromRgba', () => {
  it('returns a stable 16-char lowercase hex hash', () => {
    const hash = computeDhashFromRgba(makeRgba((x) => [x * 20, 0, 0, 255]));
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
    expect(computeDhashFromRgba(makeRgba((x) => [x * 20, 0, 0, 255]))).toEqual(hash);
  });

  it('changes when the horizontal brightness pattern is reversed', () => {
    const increasing = computeDhashFromRgba(makeRgba((x) => [x * 20, 0, 0, 255]));
    const decreasing = computeDhashFromRgba(makeRgba((x) => [(DHASH_WIDTH - 1 - x) * 20, 0, 0, 255]));
    expect(increasing).not.toEqual(decreasing);
    expect(perceptualHashDistance(increasing, decreasing)).toEqual(64);
  });

  it('composites alpha over white so transparent backgrounds hash consistently', () => {
    const transparent = makeRgba(() => [0, 0, 0, 0]);
    const white = makeRgba(() => [255, 255, 255, 255]);
    expect(computeDhashFromRgba(transparent)).toEqual(computeDhashFromRgba(white));
  });

  it('rejects buffers with the wrong dimensions', () => {
    expect(() => computeDhashFromRgba(Buffer.alloc(10))).toThrow();
  });
});

describe('perceptualHashDistance', () => {
  it('counts differing bits', () => {
    expect(perceptualHashDistance('0000000000000000', '0000000000000000')).toEqual(0);
    expect(perceptualHashDistance('0000000000000000', '0000000000000001')).toEqual(1);
    expect(perceptualHashDistance('ffffffffffffffff', '0000000000000000')).toEqual(64);
  });

  it('treats malformed hashes as maximally distant', () => {
    expect(perceptualHashDistance('abc', '0000000000000000')).toEqual(Number.MAX_SAFE_INTEGER);
  });
});
