-- Store tag lists compactly (no spaces around commas) to save Discord UI space.
UPDATE "Sticker"
SET "name" = regexp_replace("name", '[[:space:]]*,[[:space:]]*', ',', 'g')
WHERE "name" LIKE '%,%';
