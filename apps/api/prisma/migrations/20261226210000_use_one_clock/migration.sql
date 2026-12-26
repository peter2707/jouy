-- The database sets every time itself, so times made by different programs can be compared.
-- AlterTable
ALTER TABLE "messages" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();
-- AlterTable
ALTER TABLE "offers" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();
-- AlterTable
ALTER TABLE "reviews" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();
-- AlterTable
ALTER TABLE "task_photos" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();
-- AlterTable
ALTER TABLE "tasks" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp(),
ALTER COLUMN "updated_at" SET DEFAULT clock_timestamp();
-- AlterTable
ALTER TABLE "users" ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();
