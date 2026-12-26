import { Prisma } from '../generated/prisma/client';

// Pieces of SQL about what a person hasn't seen yet on a task called "t". Whatever is newer than
// their row in task_seen is new, and without a row everything is.

const seenAt = (userId: string) => Prisma.sql`
  coalesce((SELECT s.seen_at FROM task_seen s
            WHERE s.task_id = t.id AND s.user_id = ${userId}::uuid), '-infinity')`;

export const unreadMessages = (userId: string) => Prisma.sql`
  (SELECT count(*)::int FROM messages m
   WHERE m.task_id = t.id AND m.sender_id <> ${userId}::uuid
     AND m.created_at > ${seenAt(userId)})`;

export const newOffers = (userId: string) => Prisma.sql`
  (SELECT count(*)::int FROM offers n
   WHERE n.task_id = t.id AND n.status = 'pending' AND n.created_at > ${seenAt(userId)})`;

/** For a worker's accepted offer called "o". Their first look after that adds the row. */
export const justAccepted = (userId: string) => Prisma.sql`
  (o.status = 'accepted' AND t.status = 'assigned' AND NOT EXISTS (
     SELECT 1 FROM task_seen s WHERE s.task_id = t.id AND s.user_id = ${userId}::uuid))`;
