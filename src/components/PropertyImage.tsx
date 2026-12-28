import { Building2 } from 'lucide-react';
import { useState } from 'react';

interface PropertyImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function PropertyImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Sin fotografía autorizada',
}: PropertyImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E6ECE8] via-[#EEF2EE] to-[#DCE5E1] text-[#183F46]/70 px-4 text-center ${className}`}>
        <Building2 className="w-8 h-8 mb-2 stroke-[1.5]" />
        <span className="text-xs font-medium">{fallbackTitle}</span>
      </div>
    );
  }

  return <img src={src} alt={alt} onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
