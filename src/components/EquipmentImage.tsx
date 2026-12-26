import { useState } from 'react';
import { Camera } from 'lucide-react';

interface EquipmentImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
}

export function EquipmentImage({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover',
}: EquipmentImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-100 via-stone-100 to-zinc-200 text-zinc-500 p-4 text-center">
        <Camera className="w-7 h-7 mb-2 text-zinc-400" strokeWidth={1.5} />
        <span className="text-xs font-medium text-zinc-600 line-clamp-1">
          {category || 'Studio Equipment'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
