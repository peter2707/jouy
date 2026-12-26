// Pictures help people who read slowly. Drawn as plain lines, so there is nothing to download.
const DRAWINGS: Record<string, string> = {
  cleaning: 'M5 10h14l-1.6 10H6.6zM5 10a7 6 0 0 1 14 0',
  repairs: 'M4 20l8.5-8.5M9 7l4-4 8 8-4 4z',
  moving:
    'M2 6h12v10H2zM14 10h4l4 3.5V16h-8M5 18.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15.5 18.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  delivery: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  tutoring:
    'M12 6C10 4.3 7 4 3.5 4v14c3.5 0 6.5.3 8.5 2 2-1.7 5-2 8.5-2V4C17 4 14 4.3 12 6zM12 6v14',
};
const OTHER = 'M5 5h14v14H5zM9 12h6';

/** Decoration next to the category's name, so screen readers skip it. */
export function CategoryIcon({ slug }: { slug: string }) {
  return (
    <span className="icon" aria-hidden="true">
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={DRAWINGS[slug] ?? OTHER} />
      </svg>
    </span>
  );
}
