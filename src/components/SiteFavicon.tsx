import { useState } from 'react';
import { Globe } from 'lucide-react';
import { extractDomain, isAetherUrl } from '../core/utils';

interface SiteFaviconProps {
  url: string;
  size?: number;
  className?: string;
}

export function SiteFavicon({ url, size = 16, className = '' }: SiteFaviconProps) {
  const [failed, setFailed] = useState(false);

  if (isAetherUrl(url) || failed || !/^https?:\/\//i.test(url)) {
    return (
      <Globe
        className={`shrink-0 chrome-text-muted ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const domain = extractDomain(url);
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  return (
    <img
      src={faviconUrl}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-[4px] object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
