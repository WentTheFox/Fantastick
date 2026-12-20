import { parseStickerTags } from './sticker-tags.js';
import { perceptualHashDistance } from './perceptual-hash.js';

export interface StickerTagSource {
  id: string;
  name: string;
  createdBy: bigint;
  updatedAt: Date | null;
  pack: {
    public: boolean;
    createdBy: bigint;
  };
  telegramSticker: {
    perceptualHash: string | null;
  } | null;
}

// dHash tolerates small resizes/recompression without matching unrelated images.
export const maxReusedTagHashDistance = 5;

/**
 * Finds tags to reuse from an already-tagged sticker whose image hash is identical
 * or near-identical to the target. Only public packs and the target pack owner's
 * own packs are considered, so one user's private labels don't leak into another's.
 */
export const findReusableStickerTags = (
  hash: string | null,
  sources: readonly StickerTagSource[],
  { createdBy }: { createdBy: bigint },
): string[] | null => {
  if (!hash) return null;

  let best: { tags: string[]; distance: number; isPublic: boolean } | null = null;
  for (const source of sources) {
    const sourceHash = source.telegramSticker?.perceptualHash;
    if (!sourceHash) continue;
    const isPublic = source.pack.public;
    if (!isPublic && source.pack.createdBy !== createdBy) continue;

    const distance = perceptualHashDistance(hash, sourceHash);
    if (distance > maxReusedTagHashDistance) continue;
    const tags = parseStickerTags(source.name);
    if (tags.length === 0) continue;

    const isBetter = !best
      || distance < best.distance
      || (distance === best.distance && isPublic && !best.isPublic);
    if (isBetter) {
      best = { tags, distance, isPublic };
    }
  }

  return best?.tags ?? null;
};
