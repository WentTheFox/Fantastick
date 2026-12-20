import { Prisma } from '../../generated/prisma/client.js';
import { StickerWhereInput } from '../../generated/prisma/models/Sticker.js';
import { getAvailablePackWhere } from '../find-available-sticker-packs.js';
import { getPackDisplayName } from '../get-formatted-pack-name.js';
import { getFormattedStickerName } from '../get-formatted-sticker-name.js';
import { getNonNsfwStickerFilter } from '../get-non-nsfw-sticker-filter.js';

/**
 * What the sticker search is made of: the visibility rules, the shape of a result, the
 * query matching and the ranking.
 */
export interface StickerSearchMatch {
  id: string;
  packId: string;
  order: number;
  displayName: string;
  packDisplayName: string;
}

export interface StickerSearchOptions {
  nsfw: boolean;
  excludeImported: boolean;
  query: string;
  limit: number;
}

export const defaultSearchLimit = 25;

/** The one definition of which stickers a user may see (own + public packs, rating, imports). */
export const getVisibleStickerWhere = (userId: string, { nsfw, excludeImported }: Pick<StickerSearchOptions, 'nsfw' | 'excludeImported'>): StickerWhereInput => ({
  deletedAt: null,
  ...getNonNsfwStickerFilter(nsfw),
  ...(excludeImported ? { telegramStickerId: null } : {}),
  pack: getAvailablePackWhere(userId, nsfw),
});

export const visibleStickerSelect = {
  id: true,
  name: true,
  packId: true,
  order: true,
  telegramSticker: { select: { emoji: true, order: true } },
  pack: { select: { name: true, telegramPack: { select: { title: true } } } },
} satisfies Prisma.StickerSelect;

export type VisibleSticker = Prisma.StickerGetPayload<{ select: typeof visibleStickerSelect }>;

/**
 * Normalises typed text, including a full autocomplete suggestion pasted or submitted as free
 * text ("name:🤭#53 dbleki/chuckle (Pack - https://…)"): a leading "name:" option label is
 * dropped and whitespace is collapsed.
 */
export const normalizeSearchQuery = (query: string) => query
  .trim()
  .replace(/^name:\s*/i, '')
  .replace(/\s+/g, ' ')
  .toLowerCase();

export const toStickerSearchMatch = (sticker: VisibleSticker): StickerSearchMatch => ({
  id: sticker.id,
  packId: sticker.packId,
  order: sticker.order,
  displayName: getFormattedStickerName(sticker),
  packDisplayName: getPackDisplayName(sticker.pack),
});

/**
 * Matches the sticker's display name, or the full "name (pack)" label the autocomplete shows
 * (so a suggestion typed back verbatim, even one cut at 100 characters, still resolves).
 */
export const matchesSearchQuery = (match: Pick<StickerSearchMatch, 'displayName' | 'packDisplayName'>, normalizedQuery: string) => (
  !normalizedQuery
  || match.displayName.toLowerCase().includes(normalizedQuery)
  || `${match.displayName} (${match.packDisplayName})`.replace(/\s+/g, ' ').toLowerCase().includes(normalizedQuery)
);

/**
 * Queries that refer to the rendered sticker rather than a tag prefix: Telegram emoji/position
 * references and full autocomplete labels (including emoji) pasted back as free text. These
 * fall back to matching the display name and pack suffix instead of the tag index.
 */
export const isStickerDisplayQuery = (normalizedQuery: string) => (
  /[^\x20-\x7E]/.test(normalizedQuery)
  || (normalizedQuery.includes(' (') && normalizedQuery.endsWith(')'))
  || /#\d+/.test(normalizedQuery)
);

/**
 * The single ranking every search path uses: the caller's most-used stickers first, then by
 * sticker order, then by id. The id tiebreak makes the order total, so equal candidates can
 * never come out differently between paths (or between runs).
 */
export const compareStickerRank = (usageById: ReadonlyMap<string, number>) => (a: Pick<StickerSearchMatch, 'id' | 'order'>, b: Pick<StickerSearchMatch, 'id' | 'order'>) => (
  (usageById.get(b.id) ?? 0) - (usageById.get(a.id) ?? 0)
  || a.order - b.order
  || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
);
