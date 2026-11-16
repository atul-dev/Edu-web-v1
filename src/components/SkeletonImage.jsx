import { useState } from 'react';

/**
 * Image with a soft skeleton-shimmer loading state.
 * - Shimmer shows until the image fires `onLoad`
 * - Falls back to an emoji tile if the image fails
 */
export default function SkeletonImage({
  src,
  alt = '',
  emoji = '🎓',
  className = '',
  imgClassName = '',
  eager = false,
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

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
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-700 ease-out ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      )}
    </div>
  );
}