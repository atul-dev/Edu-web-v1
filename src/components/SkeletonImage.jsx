import { useEffect, useRef, useState } from 'react';

/**
 * Image with a soft skeleton-shimmer loading state.
 * - Shimmer shows until the image fires `onLoad`
 * - Falls back to an emoji tile if the image fails
 * - Optional srcSet/sizes for sharp, right-sized responsive images
 */
export default function SkeletonImage({
  src,
  srcSet,
  sizes,
  alt = '',
  emoji = '🎓',
  className = '',
  imgClassName = '',
  eager = false,
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef(null);

  // If the image was already cached, onLoad can fire before React attaches
  // the handler — check `complete` so it never stays invisible.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete) {
      if (img.naturalWidth > 0) setLoaded(true);
      else setFailed(true);
    }
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-stone-200/70 ${className}`}>
      {!loaded && !failed && (
        <div className="absolute inset-0 overflow-hidden bg-stone-200">
          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
          <span className="absolute inset-0 grid place-items-center text-fluid-lg opacity-60">
            {emoji}
          </span>
        </div>
      )}

      {failed ? (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-stone-100 to-stone-200 text-4xl">
          <span aria-hidden="true">{emoji}</span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : undefined}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          // Eager (above-the-fold) images show straight away: browsers ignore invisible
          // images when timing Largest Contentful Paint, so a fade-in delays it.
          className={`h-full w-full object-cover ${
            eager ? 'opacity-100' : `transition-opacity duration-700 ease-out ${loaded ? 'opacity-100' : 'opacity-0'}`
          } ${imgClassName}`}
        />
      )}
    </div>
  );
}
