import emojiData from 'emojibase-data/en/compact.json' with { type: 'json' };

interface CompactEmojiEntry {
  label?: string;
  tags?: string[];
  unicode?: string;
}

const maxEmojiTags = 3;
const maxEmojiTagLength = 24;

// Generic words that show up in almost every CLDR emoji label/tag list and make
// unhelpful search tags on their own (plus colours, which rarely identify a sticker).
const stopWords = new Set([
  'a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'is', 'it', 'of', 'on', 'or',
  'to', 'with', 'the', 'face', 'faces', 'feels', 'af', 'tool', 'loudly', 'symbol',
  'sign', 'mark', 'button', 'key', 'flag', 'regional', 'indicator',
  'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'brown', 'black', 'white', 'grey', 'gray',
]);

const stripVariationAndSkinTone = (value: string) => value
  .replace(/[\uFE0E\uFE0F]/g, '')
  .replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '');

const graphemeSegmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const firstGrapheme = (value: string): string => {
  for (const { segment } of graphemeSegmenter.segment(value)) {
    return segment;
  }
  return value;
};

const emojiByUnicode = new Map<string, CompactEmojiEntry>();
for (const entry of emojiData as CompactEmojiEntry[]) {
  if (!entry.unicode) continue;
  const key = stripVariationAndSkinTone(entry.unicode);
  if (key.length > 0 && !emojiByUnicode.has(key)) {
    emojiByUnicode.set(key, entry);
  }
}

const sanitizeEmojiTag = (value: string) => value
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, maxEmojiTagLength);

const pushCandidateTag = (tags: string[], seen: Set<string>, raw: string) => {
  const tag = sanitizeEmojiTag(raw);
  if (tag.length < 2 || stopWords.has(tag) || seen.has(tag)) return;
  seen.add(tag);
  tags.push(tag);
};

/**
 * Derives up to three normalised tags for a Telegram sticker emoji from the
 * published CLDR/Emojibase English label and keyword list. Returns no tags when
 * the emoji is unknown, so callers can leave the sticker without an auto name.
 */
export const getEmojiTags = (emoji: string): string[] => {
  const raw = emoji.trim();
  if (raw.length === 0) return [];

  const normalized = stripVariationAndSkinTone(raw);
  const entry = emojiByUnicode.get(normalized)
    ?? emojiByUnicode.get(stripVariationAndSkinTone(firstGrapheme(raw)));
  if (!entry) return [];

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const word of (entry.label ?? '').split(/\s+/)) {
    pushCandidateTag(tags, seen, word);
    if (tags.length >= maxEmojiTags) return tags;
  }
  for (const word of entry.tags ?? []) {
    pushCandidateTag(tags, seen, word);
    if (tags.length >= maxEmojiTags) return tags;
  }

  return tags;
};
