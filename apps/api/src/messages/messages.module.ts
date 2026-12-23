import { Module } from '@nestjs/common';

/**
 * Messages between the poster and the accepted worker.
 *
 * TODO(feature: messages):
 * - GET /tasks/:id/messages and POST /tasks/:id/messages
 * - Only the poster and the accepted worker may read or write. Return 403 for anyone else.
 */
@Module({})
export class MessagesModule {}
