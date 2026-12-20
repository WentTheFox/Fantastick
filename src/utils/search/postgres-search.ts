import { AutocompleteInteraction, CommandInteraction } from 'discord.js';
import { StickerWhereInput } from '../../generated/prisma/models/Sticker.js';
import { InteractionContext } from '../../types/contexts/interaction.context.js';
import { escapeLikePrefix, parseStickerTags } from '../sticker-tags.js';
import {
  compareStickerRank,
  defaultSearchLimit,
  getVisibleStickerWhere,
  isStickerDisplayQuery,
  matchesSearchQuery,
  normalizeSearchQuery,
  StickerSearchMatch,
  StickerSearchOptions,
  toStickerSearchMatch,
  visibleStickerSelect,
} from './visible-stickers.js';

const getTagPrefixWhere = (tagPrefixes: readonly string[]): StickerWhereInput => tagPrefixes.length === 0
  ? {}
  : {
    AND: tagPrefixes.map(prefix => ({
      tags: {
        some: {
          tag: {
            name: { startsWith: escapeLikePrefix(prefix) },
          },
        },
      },
    })),
  };

/**
 * Sticker search straight from Postgres, the source of truth: matching tag prefixes
 * (or the rendered label for emoji/full-label queries), then the caller's most-used
 * matches first, then by sticker order, then id.
 */
export const searchStickersInPostgres = async (context: Pick<InteractionContext, 'db'>, interaction: CommandInteraction | AutocompleteInteraction, { nsfw = false, excludeImported = false, query = '', limit = defaultSearchLimit }: Partial<StickerSearchOptions> = {}): Promise<StickerSearchMatch[]> => {
  const { db } = context;
  const userId = interaction.user.id;
  const normalizedQuery = normalizeSearchQuery(query);
  const useDisplaySearch = isStickerDisplayQuery(normalizedQuery);
  const tagPrefixes = useDisplaySearch ? [] : parseStickerTags(normalizedQuery);

  const [stickers, usageRows] = await Promise.all([
    db.sticker.findMany({
      select: visibleStickerSelect,
      where: {
        ...getVisibleStickerWhere(userId, { nsfw, excludeImported }),
        ...getTagPrefixWhere(tagPrefixes),
      },
    }),
    db.stickerUsage.findMany({
      select: { stickerId: true, count: true },
      where: { userId: BigInt(userId) },
    }),
  ]);
  const usageById = new Map(usageRows.map(row => [row.stickerId, row.count]));
  const matches = stickers.map(toStickerSearchMatch);

  return (useDisplaySearch ? matches.filter(match => matchesSearchQuery(match, normalizedQuery)) : matches)
    .sort(compareStickerRank(usageById))
    .slice(0, limit);
};
