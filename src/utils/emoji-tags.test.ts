import { describe, expect, it } from 'vitest';
import { getEmojiTags } from './emoji-tags.js';

describe('getEmojiTags', () => {
  it('derives normalised tags from the published CLDR/Emojibase entry', () => {
    const tags = getEmojiTags('😂');

    expect(tags).toContain('joy');
    expect(tags).toContain('tears');
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.length).toBeLessThanOrEqual(3);
  });

  it('matches variation-selector variants and strips them for lookup', () => {
    expect(getEmojiTags('❤️')).toEqual(getEmojiTags('❤'));
    expect(getEmojiTags('❤️')).toContain('heart');
  });

  it('falls back to the first grapheme for concatenated emoji text', () => {
    expect(getEmojiTags('😀🎉')).toEqual(getEmojiTags('😀'));
  });

  it('returns no tags for blank or unknown input', () => {
    expect(getEmojiTags('')).toEqual([]);
    expect(getEmojiTags('   ')).toEqual([]);
    expect(getEmojiTags('x')).toEqual([]);
  });

  it('only emits safe lowercase ASCII search tags with no duplicates', () => {
    for (const emoji of ['😂', '😭', '🦊', '🐾', '🤯', '👍', '🥺', '👋', '🔥', '😹']) {
      const tags = getEmojiTags(emoji);
      expect(tags.length).toBeLessThanOrEqual(3);
      expect(new Set(tags).size).toEqual(tags.length);
      for (const tag of tags) {
        expect(tag).toMatch(/^[a-z0-9_]+$/);
        expect(tag.length).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
