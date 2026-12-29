import React, { useState } from 'react';
import { BrandSettings } from '../types/survey';

interface BrandMarkProps {
  brand: BrandSettings;
  height?: number;
  showText?: boolean;
  inverted?: boolean;
  noTruncate?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  brand,
  height,
  showText = true,
  inverted = false,
  noTruncate = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const logoH = Math.min(64, Math.max(24, height ?? brand.logoHeight ?? 36));
  const hasLogo = Boolean(brand.logoUrl && !imgError);

  return (
    <span className={`inline-flex items-center gap-3 ${noTruncate ? '' : 'shrink-0'} ${className}`}>
      {hasLogo ? (
        <img
          src={brand.logoUrl}
          alt={brand.organizationName || brand.projectName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          style={{ height: `${logoH}px`, maxWidth: noTruncate ? '220px' : '160px' }}
          className="w-auto object-contain shrink-0 block"
        />
      ) : (
        <span
          className="inline-flex items-center justify-center rounded-lg shrink-0"
          style={{
            width: `${Math.min(logoH, 36)}px`,
            height: `${Math.min(logoH, 36)}px`,
            backgroundColor: inverted ? 'rgba(255,255,255,0.14)' : brand.primaryColor || '#1d4ed8',
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
            <path
              d="M4 17L9.5 6L15 17M6.5 13.5H12.5"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="18.5" cy="9" r="2.2" fill="#a78bfa" />
            <path d="M18.5 13.5V17" stroke="white" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </span>
      )}
      {showText && (
        <span
          className={`font-display font-bold ${
            noTruncate
              ? 'text-lg tracking-normal whitespace-normal break-words leading-snug'
              : 'text-sm sm:text-base tracking-tight whitespace-nowrap truncate'
          } ${inverted ? 'text-white' : 'text-slate-900'}`}
        >
          {brand.projectName}
        </span>
      )}
    </span>
  );
};
