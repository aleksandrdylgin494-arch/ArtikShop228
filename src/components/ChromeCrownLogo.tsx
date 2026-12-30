import { useId } from 'react';

interface ChromeCrownProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

export function ChromeCrownIcon({ size = 28, className = '', glow = false }: ChromeCrownProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={glow ? { filter: 'drop-shadow(0 0 14px rgba(229,231,235,0.28))' } : undefined}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`crown-main-${uid}`} x1="0" y1="0" x2="64" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#858A92" />
          <stop offset="28%" stopColor="#F7F8FA" />
          <stop offset="52%" stopColor="#BFC3C8" />
          <stop offset="76%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#55585D" />
        </linearGradient>
        <linearGradient id={`crown-base-${uid}`} x1="8" y1="36" x2="56" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#55585D" />
          <stop offset="50%" stopColor="#E5E7EB" />
          <stop offset="100%" stopColor="#7A7F86" />
        </linearGradient>
      </defs>
      <path
        d="M8 34L4 14L19 24L32 6L45 24L60 14L56 34H8Z"
        fill={`url(#crown-main-${uid})`}
        stroke="#F7F8FA"
        strokeWidth="0.9"
        strokeOpacity="0.65"
        strokeLinejoin="round"
      />
      <rect x="9" y="37" width="46" height="6" rx="2.5" fill={`url(#crown-base-${uid})`} />
      <circle cx="32" cy="6" r="2.6" fill="#F7F8FA" />
      <circle cx="4" cy="14" r="2.2" fill="#E5E7EB" />
      <circle cx="60" cy="14" r="2.2" fill="#E5E7EB" />
    </svg>
  );
}

export function BrandWordmark({
  name = 'ARTIKSHOP',
  shimmer = true,
  glow = true,
}: {
  name?: string;
  shimmer?: boolean;
  glow?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <ChromeCrownIcon size={24} glow={glow} />
      <span
        className={`font-display text-sm sm:text-base font-bold tracking-[0.14em] chrome-text ${
          shimmer ? 'chrome-sheen-anim' : ''
        }`}
      >
        {name}
      </span>
    </span>
  );
}
