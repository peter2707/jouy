-- CreateEnum
CREATE TYPE "country" AS ENUM ('KH');

-- Everyone so far is in Cambodia. The default only fills existing rows.
ALTER TABLE "users" ADD COLUMN "country" "country" NOT NULL DEFAULT 'KH';
ALTER TABLE "users" ALTER COLUMN "country" DROP DEFAULT;

-- Existing categories get their Chinese name, or the English one if we don't know them.
ALTER TABLE "categories" ADD COLUMN "name_zh" TEXT;
UPDATE "categories" SET "name_zh" = CASE "slug"
  WHEN 'cleaning' THEN '清洁'
  WHEN 'repairs' THEN '维修'
  WHEN 'moving' THEN '搬家'
  WHEN 'delivery' THEN '配送'
  WHEN 'tutoring' THEN '家教'
  ELSE "name_en"
END;
ALTER TABLE "categories" ALTER COLUMN "name_zh" SET NOT NULL;
