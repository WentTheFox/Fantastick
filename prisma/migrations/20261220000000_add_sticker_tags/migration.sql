-- Align Sticker.name with the Prisma schema's text type so normalised
-- comma-separated names cannot overflow the legacy VARCHAR(255) column.
ALTER TABLE "Sticker" ALTER COLUMN "name" TYPE TEXT;

-- CreateTable
CREATE TABLE "Tag" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StickerTag" (
    "stickerId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "StickerTag_pkey" PRIMARY KEY ("stickerId","tagId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

-- CreateIndex: supports prefix matching (LIKE 'prefix%') on Tag.name
CREATE INDEX "Tag_name_prefix_idx" ON "Tag"("name" varchar_pattern_ops);

-- CreateIndex
CREATE INDEX "StickerTag_tagId_stickerId_idx" ON "StickerTag"("tagId","stickerId");

-- AddForeignKey
ALTER TABLE "StickerTag" ADD CONSTRAINT "StickerTag_stickerId_fkey" FOREIGN KEY ("stickerId") REFERENCES "Sticker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StickerTag" ADD CONSTRAINT "StickerTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: split existing names on commas and legacy slashes, trim, lowercase,
-- collapse whitespace to underscores, drop empty/duplicate tags per sticker.
CREATE TEMP TABLE "_StickerTagBackfill" AS
WITH parts AS (
    SELECT
        s."id" AS "stickerId",
        p."part",
        p."ordinality" AS "ord"
    FROM "Sticker" s
    CROSS JOIN LATERAL regexp_split_to_table(s."name", '[,/]') WITH ORDINALITY AS p("part", "ordinality")
), normalized AS (
    SELECT
        "stickerId",
        "ord",
        regexp_replace(lower(btrim("part")), '[[:space:]]+', '_', 'g') AS "name"
    FROM parts
), deduped AS (
    SELECT DISTINCT ON ("stickerId", "name")
        "stickerId",
        "name",
        "ord"
    FROM normalized
    WHERE "name" <> ''
    ORDER BY "stickerId", "name", "ord"
)
SELECT "stickerId", "name", "ord"
FROM deduped;

-- Sticker.name becomes the canonical comma-joined list of its tags, keeping
-- each tag's first-seen order.
UPDATE "Sticker" s
SET "name" = joined."name"
FROM (
    SELECT
        "stickerId",
        string_agg("name", ', ' ORDER BY "ord") AS "name"
    FROM "_StickerTagBackfill"
    GROUP BY "stickerId"
) joined
WHERE s."id" = joined."stickerId";

INSERT INTO "Tag" ("id", "name", "createdAt")
SELECT gen_random_uuid(), "name", CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "name" FROM "_StickerTagBackfill") AS tags
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "StickerTag" ("stickerId", "tagId")
SELECT backfill."stickerId", tag."id"
FROM "_StickerTagBackfill" backfill
JOIN "Tag" tag ON tag."name" = backfill."name"
ON CONFLICT ("stickerId", "tagId") DO NOTHING;

DROP TABLE "_StickerTagBackfill";
