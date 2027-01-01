import { useState } from 'react';
import { Wrench } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  loading?: 'eager' | 'lazy';
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
}: ImageWithFallbackProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#102A43] via-[#193B5C] to-[#0F6E50] p-8 text-center text-white ${className}`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
          <Wrench className="h-6 w-6 text-white" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-semibold tracking-tight text-white/90">
          {fallbackTitle}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
