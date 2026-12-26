interface BrandLogoProps {
  size?: 'sm' | 'md';
}

export function BrandLogo({ size = 'md' }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-[15px]' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#18181B" />
        {/* Viewfinder corner brackets */}
        <path
          d="M8 13V9.5C8 8.67157 8.67157 8 9.5 8H13"
          stroke="#FAFAF9"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M23 8H26.5C27.3284 8 28 8.67157 28 9.5V13"
          stroke="#FAFAF9"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M28 23V26.5C28 27.3284 27.3284 28 26.5 28H23"
          stroke="#FAFAF9"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M13 28H9.5C8.67157 28 8 27.3284 8 26.5V23"
          stroke="#FAFAF9"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Precision shutter aperture / locker iris */}
        <circle cx="18" cy="18" r="5.25" stroke="#F59E0B" strokeWidth="1.9" />
        <circle cx="18" cy="18" r="1.9" fill="#F59E0B" />
      </svg>

      <span
        className={`font-brand ${textSize} font-extrabold tracking-[-0.035em] leading-none text-zinc-900`}
      >
        Frame<span className="text-amber-700">Locker</span>
      </span>
    </span>
  );
}
