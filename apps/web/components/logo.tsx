/** The Jouy mark: a J that is also a person reaching out. The same drawing as app/icon.svg. */
export function Logo({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#0b6b4b" />
      <g transform="translate(4 0)">
        <path
          d="M39 25v16a11.5 11.5 0 0 1-23 0"
          fill="none"
          stroke="#fff"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx="39" cy="12.5" r="5.8" fill="#ffc53d" />
      </g>
    </svg>
  );
}
