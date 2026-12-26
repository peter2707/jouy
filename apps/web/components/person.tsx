import type { PersonSummary } from '@jouy/shared';
import Link from 'next/link';
import { Avatar } from './avatar';
import { RatingStars } from './stars';

/** Someone's picture, name and stars. The name is a link if they have a page to open. */
export function Person({ person, href }: { person: PersonSummary; href?: string }) {
  const name = <strong>{person.name}</strong>;
  return (
    <div className="person-row">
      <Avatar url={person.photoUrl} />
      <div>
        <div>{href ? <Link href={href}>{name}</Link> : name}</div>
        <RatingStars {...person} />
      </div>
    </div>
  );
}
