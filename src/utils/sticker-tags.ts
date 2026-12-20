/**
 * Normalises one sticker tag: trims it, lowercases it, and turns any whitespace
 * run into an underscore. Commas are separators, never part of a tag.
 */
export const normalizeStickerTag = (value: string) => value
  .trim()
  .replace(/\s+/g, '_')
  .toLowerCase();

/**
 * Splits a comma-separated sticker tag/name input into normalised, unique tags,
 * preserving first-seen order.
 */
export const parseStickerTags = (input: string) => {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const part of input.split(',')) {
    const tag = normalizeStickerTag(part);
    if (tag.length === 0 || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
};

/**
 * The canonical sticker name is the compact comma-joined list of its normalised
 * tags (no spaces after commas, to stay within Discord UI string length limits).
 */
export const normalizeStickerNameInput = (input: string) => {
  const tags = parseStickerTags(input);
  return { tags, name: tags.join(',') };
};

/**
 * Prisma's startsWith/contains filters pass the value to LIKE without escaping
 * wildcards, and underscores are normal tag characters here (spaces become `_`).
 * Escape LIKE metacharacters so a tag prefix matches literally.
 */
export const escapeLikePrefix = (prefix: string) => prefix.replace(/[\\%_]/g, '\\$&');

/** Prisma nested-create input connecting a sticker to its (upserted) tags. */
export const getStickerTagsNestedCreate = (tagNames: readonly string[]) => tagNames.length === 0
  ? undefined
  : {
    create: tagNames.map(name => ({
      tag: {
        connectOrCreate: {
          where: { name },
          create: { name },
        },
      },
    })),
  };
