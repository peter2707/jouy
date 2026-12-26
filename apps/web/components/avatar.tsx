import Image from 'next/image';

/** Someone's picture, or a drawing of a person. Always shown beside their name, so it has no alt. */
export function Avatar({ url, size = 48 }: { url: string | null; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      {url ? (
        // The link expires after an hour, so Next.js can't optimise and cache it.
        <Image src={url} alt="" width={size} height={size} unoptimized />
      ) : (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="18" r="8" fill="currentColor" />
          <path d="M8 44a16 14 0 0 1 32 0z" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
