-- Whether a small copy is stored next to the photo. Older photos have none.
ALTER TABLE "task_photos" ADD COLUMN "has_small" BOOLEAN NOT NULL DEFAULT false;
