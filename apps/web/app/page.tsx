import Link from 'next/link';
import { NearbyTasks } from '../components/nearby-tasks';

export default function HomePage() {
  return (
    <main>
      <h1>Get your task done by someone nearby</h1>
      <p>Post a task, compare offers from local workers, and pick the one you like.</p>
      <p>
        <Link href="/tasks/new">Post a task</Link>
      </p>
      <NearbyTasks />
    </main>
  );
}
