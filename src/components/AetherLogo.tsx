interface AetherLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/** Official Vanta-Aether app icon — shared across desktop, mobile APK, and browser chrome */
export function AetherLogo({ size = 28, className = '' }: AetherLogoProps) {
  return (
    <img
      src="./icon-192.png"
      width={size}
      height={size}
      alt="Vanta-Aether"
      draggable={false}
      className={`shrink-0 select-none rounded-[22%] object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
