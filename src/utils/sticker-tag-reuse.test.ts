import { describe, expect, it } from 'vitest';
import { findReusableStickerTags, StickerTagSource } from './sticker-tag-reuse.js';

const source = (overrides: Partial<StickerTagSource> & { id: string; hash: string | null; name: string; public?: boolean; owner?: bigint }): StickerTagSource => ({
  id: overrides.id,
  name: overrides.name,
  createdBy: overrides.owner ?? 1n,
  updatedAt: null,
  pack: {
    public: overrides.public ?? true,
    createdBy: overrides.owner ?? 1n,
  },
  telegramSticker: {
    perceptualHash: overrides.hash,
  },
});

describe('findReusableStickerTags', () => {
  const targetHash = '0000000000000000';

  it('reuses tags from an identical hash in a public pack', () => {
    expect(findReusableStickerTags(targetHash, [
      source({ id: 'a', hash: targetHash, name: 'fox,happy' }),
    ], { createdBy: 42n })).toEqual(['fox', 'happy']);
  });

  it('tolerates a small hamming distance from recompression/resizing', () => {
    expect(findReusableStickerTags(targetHash, [
      source({ id: 'a', hash: '000000000000001f', name: 'classic' }),
    ], { createdBy: 42n })).toEqual(['classic']);
  });

  it('prefers the closest hash and then a public source', () => {
    const sources = [
      source({ id: 'far', hash: '0000000000000003', name: 'far' }),
      source({ id: 'private', hash: targetHash, name: 'private_label', public: false, owner: 7n }),
      source({ id: 'public', hash: targetHash, name: 'public_label', public: true, owner: 7n }),
    ];
    expect(findReusableStickerTags(targetHash, sources, { createdBy: 42n })).toEqual(['public_label']);
  });

  it('ignores unreachable private sources but allows the same owner\'s private packs', () => {
    expect(findReusableStickerTags(targetHash, [
      source({ id: 'a', hash: targetHash, name: 'mine', public: false, owner: 42n }),
    ], { createdBy: 42n })).toEqual(['mine']);

    expect(findReusableStickerTags(targetHash, [
      source({ id: 'a', hash: targetHash, name: 'theirs', public: false, owner: 7n }),
    ], { createdBy: 42n })).toBeNull();
  });

  it('ignores distant hashes, missing hashes and blank source names', () => {
    expect(findReusableStickerTags(targetHash, [
      source({ id: 'far', hash: 'ffffffffffffffff', name: 'far' }),
      source({ id: 'none', hash: null, name: 'none' }),
      source({ id: 'blank', hash: targetHash, name: ' , ' }),
    ], { createdBy: 42n })).toBeNull();
    expect(findReusableStickerTags(null, [
      source({ id: 'a', hash: targetHash, name: 'ok' }),
    ], { createdBy: 42n })).toBeNull();
  });
});
