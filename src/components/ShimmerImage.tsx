import { useCallback, useEffect, useRef, useState } from 'react';
import { sizedImage } from '@/lib/imageSize';

interface ShimmerImageProps {
  src: string;
  alt: string;
  className?: string;
  onClick?: () => void;
  loading?: 'lazy' | 'eager';
  /** object-position : partie de l'affiche à montrer quand elle est rognée */
  position?: string;
  /** Largeur demandée au serveur pour les images Supabase (2× la taille affichée) */
  width?: number;
}

/**
 * Image avec le chargement crème du site (.skeleton).
 *
 * Le bloc crème est posé SOUS l'image : tant qu'elle n'est pas peinte on voit le
 * crème (jamais de blanc), et dès qu'elle l'est elle le recouvre d'un coup, sans
 * fondu. Le bloc est retiré après le décodage (sur iOS, `load` arrive avant la peinture).
 */
/** Images déjà affichées une fois : au retour sur une page, elles réapparaissent
 *  directement, sans repasser par le bloc crème (comme les apps natives). */
const shown = new Set<string>();

const ShimmerImage = ({ src, alt, className = '', onClick, loading = 'lazy', position, width = 800 }: ShimmerImageProps) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(() => shown.has(src));

  const markReady = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const done = () => { shown.add(img.currentSrc || img.src); shown.add(src); setReady(true); };
    if (typeof img.decode === 'function') img.decode().then(done, done);
    else done();
  }, [src]);

  // Image déjà en cache : `load` a pu se produire avant le montage de React.
  useEffect(() => {
    if (shown.has(src)) { setReady(true); return; }
    setReady(false);
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) markReady();
  }, [src, markReady]);

  return (
    <div className={`relative overflow-hidden ${className}`} onClick={onClick}>
      {!ready && <div aria-hidden className="absolute inset-0 skeleton pointer-events-none" />}
      <img
        ref={imgRef}
        src={sizedImage(src, width)}
        alt={alt}
        // Déjà vue : chargement immédiat et décodage synchrone, pas d'image vide au retour
        loading={shown.has(src) ? 'eager' : loading}
        decoding={shown.has(src) ? 'sync' : 'async'}
        onLoad={markReady}
        onError={() => setReady(true)}
        style={position ? { objectPosition: position } : undefined}
        className="relative w-full h-full object-cover"
      />
    </div>
  );
};

export default ShimmerImage;
