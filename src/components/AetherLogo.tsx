interface AetherLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/** Minimal geometric browser mark — flat, crisp, zero neon glow */
export function AetherLogo({ size = 28, className = '' }: AetherLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-label="Vanta-Aether"
    >
      <rect width="32" height="32" rx="8" fill="#111216" stroke="#30323b" strokeWidth="1" />
      <circle cx="16" cy="16" r="9.25" stroke="#8ab4f8" strokeWidth="1.6" strokeOpacity="0.9" />
      <path d="M16 9.5L21 16L16 22.5L11 16L16 9.5Z" fill="#eceef2" />
      <circle cx="16" cy="16" r="2.2" fill="#111216" />
    </svg>
  );
}
