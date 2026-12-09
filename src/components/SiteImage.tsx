'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

/**
 * next/image that falls back to the static original when the configured file cannot be loaded (deleted from the
 * bucket, network error, optimizer refusal): a broken admin image never leaves a hole on the home page (D-02).
 */
export default function SiteImage({
  src,
  fallbackSrc,
  alt,
  onError,
  ...rest
}: Omit<ImageProps, 'src'> & { src: string; fallbackSrc: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Failure is remembered per source: a new src (admin replaced the file) gets a fresh attempt.
  const current = failedSrc === src ? fallbackSrc : src;
  return (
    <Image
      {...rest}
      alt={alt}
      src={current}
      onError={(e) => {
        if (current !== fallbackSrc) setFailedSrc(src);
        onError?.(e);
      }}
    />
  );
}
