import { spawn } from 'node:child_process';

export const DHASH_WIDTH = 9;
export const DHASH_HEIGHT = 8;
export const DHASH_LENGTH = 16;

const expectedRgbaLength = DHASH_WIDTH * DHASH_HEIGHT * 4;
const hashTimeoutMs = 15_000;

/**
 * Computes a 64-bit difference hash (hex, 16 chars) from 9x8 RGBA pixels. Fully or
 * partially transparent pixels are composited over white so transparent sticker
 * backgrounds hash consistently.
 */
export const computeDhashFromRgba = (rgba: Buffer, width = DHASH_WIDTH, height = DHASH_HEIGHT): string => {
  if (width !== DHASH_WIDTH || height !== DHASH_HEIGHT) {
    throw new Error(`Expected ${DHASH_WIDTH}x${DHASH_HEIGHT} pixels, got ${width}x${height}`);
  }
  if (rgba.length !== expectedRgbaLength) {
    throw new Error(`Expected ${expectedRgbaLength} bytes of RGBA data, got ${rgba.length}`);
  }

  const luma: number[] = [];
  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3] / 255;
    const composite = (rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114) * alpha + 255 * (1 - alpha);
    luma.push(composite);
  }

  let hash = 0n;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const left = luma[y * width + x];
      const right = luma[y * width + x + 1];
      hash = (hash << 1n) | (left > right ? 1n : 0n);
    }
  }
  return hash.toString(16).padStart(DHASH_LENGTH, '0');
};

/**
 * Decodes an image (webp/png/gif/...) with ffmpeg, downscales it to 9x8 RGBA via
 * area averaging, and returns its dHash. Requires ffmpeg on PATH, which the app
 * already needs for animated Telegram sticker conversion.
 */
export const computePerceptualHash = async (image: Buffer): Promise<string> => {
  const child = spawn('ffmpeg', [
    '-v', 'error',
    '-i', 'pipe:0',
    '-vf', `scale=${DHASH_WIDTH}:${DHASH_HEIGHT}:flags=area,format=rgba`,
    '-frames:v', '1',
    '-f', 'rawvideo',
    'pipe:1',
  ], { stdio: ['pipe', 'pipe', 'pipe'] });

  const stdout: Buffer[] = [];
  const stderr: Buffer[] = [];
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill('SIGKILL');
  }, hashTimeoutMs);

  child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
  child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
  // The child can exit before consuming stdin (invalid image, timeout); ignore EPIPE.
  child.stdin.on('error', () => undefined);
  child.stdin.end(image);

  try {
    await new Promise<void>((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) => {
        if (code === 0) {
          resolve();
          return;
        }
        const details = Buffer.concat(stderr).toString('utf8').trim();
        reject(new Error(
          timedOut
            ? `ffmpeg timed out after ${hashTimeoutMs}ms`
            : `ffmpeg exited with ${code ?? signal}${details ? `: ${details}` : ''}`,
        ));
      });
    });
  } finally {
    clearTimeout(timeout);
  }

  const rgba = Buffer.concat(stdout);
  if (rgba.length !== expectedRgbaLength) {
    throw new Error(`ffmpeg produced ${rgba.length} bytes instead of ${expectedRgbaLength}`);
  }
  return computeDhashFromRgba(rgba);
};

/** Hamming distance between two 16-char hex hashes (0 = identical, max 64). */
export const perceptualHashDistance = (a: string, b: string): number => {
  if (a.length !== DHASH_LENGTH || b.length !== DHASH_LENGTH) {
    return Number.MAX_SAFE_INTEGER;
  }
  let xor = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let distance = 0;
  while (xor !== 0n) {
    distance += Number(xor & 1n);
    xor >>= 1n;
  }
  return distance;
};
