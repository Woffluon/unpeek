interface BrandMarkProps {
  className?: string;
  title?: string;
  /** Color of the inverted 'n' half of the ambigram. Defaults to Arctic Cyan. */
  band?: string;
}

/**
 * 180-degree rotationally symmetric "un" ambigram.
 * Upright "u" marks the sealed cold mass; inverted "n" marks the untouched hot path.
 */
export function BrandMark({ className = "", title, band = "#06748C" }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 256 256"
      width="20"
      height="20"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={className}
      fill="none"
    >
      <path
        d="M 30 26 L 42 26 L 42 154 A 20 22 0 0 0 62 176 A 20 22 0 0 0 82 154 L 82 26 L 110 26 L 110 202 L 62 202 A 48 48 0 0 1 14 154 L 14 42 Z"
        fill="currentColor"
      />
      <path
        d="M 226 230 L 214 230 L 214 102 A 20 22 0 0 0 194 80 A 20 22 0 0 0 174 102 L 174 230 L 146 230 L 146 54 L 194 54 A 48 48 0 0 1 242 102 L 242 214 Z"
        fill={band}
      />
    </svg>
  );
}
