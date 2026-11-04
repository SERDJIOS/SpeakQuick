import { useEffect, useRef } from 'react';

// Передаёт координаты курсора в CSS, чтобы тёмные блоки подсвечивались там, где пользователь водит мышью.
export function usePointerGlow() {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!element || !finePointer.matches) return undefined;
    let frame = 0;
    let point = null;
    const paint = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      element.style.setProperty('--pointer-x', `${point.x - box.left}px`);
      element.style.setProperty('--pointer-y', `${point.y - box.top}px`);
    };
    const move = event => {
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    element.addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', move);
    };
  }, []);
  return ref;
}
