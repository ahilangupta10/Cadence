import { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center bg-[#0E2820] border border-[#1E5242] text-[#52F29D] font-display font-bold ${SIZE_CLASSES[size]} ${className}`}
      >
        S
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/image_91ffc61b.png"
      alt="Striv logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 object-cover border border-[#1E5242] ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
