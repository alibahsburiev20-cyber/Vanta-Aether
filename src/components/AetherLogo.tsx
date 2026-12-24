interface AetherLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

export function AetherLogo({ size = 32, className = '', glow = false }: AetherLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      style={glow ? { filter: 'drop-shadow(0 0 18px rgb(var(--aether-accent-rgb) / 0.42))' } : undefined}
      aria-label="Vanta-Aether"
    >
      <defs>
        <linearGradient id="aether-ring-1" x1="10" y1="20" x2="54" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--aether-accent)" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#e2e8f0" stopOpacity="0.7" />
          <stop offset="100%" stopColor="var(--aether-secondary)" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="aether-core" x1="32" y1="14" x2="32" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e2436" />
          <stop offset="50%" stopColor="#05060a" />
          <stop offset="100%" stopColor="#0e1320" />
        </linearGradient>
      </defs>
      <ellipse
        cx="32"
        cy="32"
        rx="25"
        ry="10"
        transform="rotate(-24 32 32)"
        stroke="url(#aether-ring-1)"
        strokeWidth="2.1"
      />
      <ellipse
        cx="32"
        cy="32"
        rx="22"
        ry="8.5"
        transform="rotate(32 32 32)"
        stroke="rgba(226,232,240,0.45)"
        strokeWidth="1.4"
      />
      <path
        d="M32 13L43 32L32 51L21 32L32 13Z"
        fill="url(#aether-core)"
        stroke="rgba(241,245,249,0.88)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M21 32L43 32" stroke="var(--aether-accent)" strokeOpacity="0.5" strokeWidth="1" />
      <path d="M32 13L32 51" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <circle cx="32" cy="32" r="2.7" fill="var(--aether-accent)" />
    </svg>
  );
}
