import { useEffect, useRef } from 'react';

// Та же перламутровая клякса, что на главной, но без слов — для пустых мест вместо фото.
export function PearlBlob({ className = '' }) {
  const canvas = useRef(null);
  useEffect(() => {
    let scene;
    let observer;
    let disposed = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onResize = () => scene?.resize();
    import('./blob-scene.js').then(({ createBlobScene }) => {
      if (disposed || !canvas.current) return;
      try { scene = createBlobScene(canvas.current, { reducedMotion }); } catch { return; }
      observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? scene.start() : scene.stop()));
      observer.observe(canvas.current);
      window.addEventListener('resize', onResize);
    }).catch(() => {});
    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      scene?.dispose();
    };
  }, []);
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
