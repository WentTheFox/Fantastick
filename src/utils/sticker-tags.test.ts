import { describe, expect, it } from 'vitest';
import { escapeLikePrefix, normalizeStickerNameInput, parseStickerTags } from './sticker-tags.js';

describe('sticker tags', () => {
  it('splits comma-separated tags, lowercases them, turns whitespace into underscores and dedupes', () => {
    expect(normalizeStickerNameInput('  Happy  Cat , funny, happy_cat, , TOP dog ')).toEqual({
      tags: ['happy_cat', 'funny', 'top_dog'],
      name: 'happy_cat, funny, top_dog',
    });
  });

  it('keeps non-comma punctuation inside tags', () => {
    expect(parseStickerTags('happy-cat, a/b, snake_case')).toEqual(['happy-cat', 'a/b', 'snake_case']);
  });

  it('returns no tags for blank or separator-only input', () => {
    expect(normalizeStickerNameInput(' , , ')).toEqual({ tags: [], name: '' });
  });

  it('escapes LIKE metacharacters for prefix matching', () => {
    expect(escapeLikePrefix('happy_cat%\\')).toEqual('happy\\_cat\\%\\\\');
  });
});
