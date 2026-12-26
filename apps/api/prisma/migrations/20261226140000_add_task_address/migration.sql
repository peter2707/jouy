-- The full address, for the accepted worker only. Tasks from before this have none.
ALTER TABLE "tasks" ADD COLUMN "address" TEXT;
