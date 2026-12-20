-- 64-bit dHash used to reuse tags from visually identical/near-identical Telegram stickers.
ALTER TABLE "TelegramSticker" ADD COLUMN "perceptualHash" CHAR(16);
