import { ComponentType } from 'discord-api-types/v10';
import { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { EditStickerMetadataModalCustomIds } from '../constants/edit-sticker-modal-fields.js';
import { EditableSticker } from '../types/editable-sticker.js';
import { getEditStickerMetadataModalContent } from './get-edit-sticker-metadata-modal-content.js';

const t = ((key: string) => key) as TFunction;

const importedSticker = (name: string, emoji = '😂') => ({
  id: 'sticker-1',
  packId: 'pack-1',
  name,
  description: null,
  url: null,
  deleteUrl: null,
  createdBy: 1n,
  createdAt: new Date(),
  updatedAt: null,
  deletedAt: null,
  deletedBy: null,
  order: 0,
  telegramStickerId: 'telegram-sticker-1',
  nsfwOverride: null,
  telegramSticker: {
    id: 'telegram-sticker-1',
    telegramPackId: 'telegram-pack-1',
    telegramFileUniqueId: 'file-1',
    emoji,
    order: 0,
    url: 'fs://file.webp',
    deleteUrl: null,
    perceptualHash: null,
    createdAt: new Date(),
    updatedAt: null,
    deletedAt: null,
  },
  pack: {
    id: 'pack-1',
    name: '',
    createdBy: 1n,
    createdAt: new Date(),
    updatedAt: null,
    deletedAt: null,
    deletedBy: null,
    nsfw: false,
    public: false,
    telegramPackId: 'telegram-pack-1',
    telegramPack: null,
  },
}) as unknown as EditableSticker;

const getNameInput = (sticker: EditableSticker) => {
  const { components } = getEditStickerMetadataModalContent(t, sticker);
  const label = components.find(component => (
    component.type === ComponentType.Label
    && 'component' in component
    && component.component.customId === EditStickerMetadataModalCustomIds.NAME_INPUT
  ));
  if (!label || label.type !== ComponentType.Label || !('component' in label)) {
    throw new Error('Name input not found');
  }
  return label;
};

describe('getEditStickerMetadataModalContent', () => {
  it('prefills emoji-derived tags for a blank imported sticker', () => {
    const label = getNameInput(importedSticker(''));

    expect(label.component).toMatchObject({ value: 'tears,joy,crying' });
    expect(label.description).toEqual('commands.edit-sticker-metadata.components.importedSuggestedNameDescription');
  });

  it('keeps an existing imported sticker label instead of suggesting over it', () => {
    const label = getNameInput(importedSticker('my,label'));

    expect(label.component).toMatchObject({ value: 'my,label' });
    expect(label.description).toEqual('commands.edit-sticker-metadata.components.importedNameDescription');
  });
});
