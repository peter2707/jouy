import type { Metadata } from 'next';
import { TaskForm } from './task-form';

export const metadata: Metadata = { title: 'Post a task · Jouy' };

export default function NewTaskPage() {
  return (
    <main>
      <h1>Post a task</h1>
      <TaskForm />
    </main>
  );
}
