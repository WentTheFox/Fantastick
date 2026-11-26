import { AutocompleteInteraction, CommandInteraction } from 'discord.js';
import { InteractionContext } from '../types/contexts/interaction.context.js';
import { searchStickersInPostgres } from './search/postgres-search.js';
import { StickerSearchMatch, StickerSearchOptions } from './search/visible-stickers.js';

/**
 * The one entry point for finding stickers by typed text: used by every sticker-name
 * autocomplete and by the sticker command's free-typed (non-UUID) input. Postgres is the
 * only search backend (there used to be an optional OpenSearch index in front of it).
 */
export const findStickers = (context: Pick<InteractionContext, 'db' | 'logger'>, interaction: CommandInteraction | AutocompleteInteraction, options: Partial<StickerSearchOptions> = {}): Promise<StickerSearchMatch[]> => (
  searchStickersInPostgres(context, interaction, options)
);
