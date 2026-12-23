import { Controller, Get, NotImplementedException, Param, Post } from '@nestjs/common';

/**
 * Tasks: post, browse, view, cancel and complete.
 *
 * TODO(feature: post a task), see docs/first-feature.md:
 * - POST /tasks: signed-in users only, validate with the shared schema, save, return 201.
 * - GET /tasks?lat=&lng=&radiusKm=&category=: open tasks nearby (PostGIS ST_DWithin).
 * - GET /tasks/:id
 * Later: PATCH /tasks/:id, POST /tasks/:id/cancel, POST /tasks/:id/complete,
 * POST /tasks/:id/photos/upload-url (short-lived Blob Storage link).
 */
@Controller('tasks')
export class TasksController {
  @Post()
  create() {
    throw new NotImplementedException('TODO: post a task');
  }

  @Get()
  list() {
    throw new NotImplementedException('TODO: browse nearby tasks');
  }

  @Get(':id')
  get(@Param('id') id: string) {
    throw new NotImplementedException(`TODO: get task ${id}`);
  }
}
