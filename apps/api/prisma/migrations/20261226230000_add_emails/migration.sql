-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_updates" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "task_emails" (
    "task_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "sent_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_emails_pkey" PRIMARY KEY ("task_id","user_id")
);

-- AddForeignKey
ALTER TABLE "task_emails" ADD CONSTRAINT "task_emails_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_emails" ADD CONSTRAINT "task_emails_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

