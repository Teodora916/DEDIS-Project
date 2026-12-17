import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProductImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  iconClassName?: string;
}

/** Product photo with a neutral placeholder when there is no image or it fails to load. */
export function ProductImage({ src, alt, className, iconClassName }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div className={cn('flex items-center justify-center text-primary/40', className)} role="img" aria-label={alt}>
        <Lightbulb className={cn('w-1/3 h-1/3', iconClassName)} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className={cn('object-contain mix-blend-multiply dark:mix-blend-normal', className)}
    />
  );
}
