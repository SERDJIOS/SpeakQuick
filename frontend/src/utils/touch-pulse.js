import { useEffect, useRef, useState } from 'react';

// Касание пальцем проигрывает ту же дугу, что и наведение мышью: заливка, короткая пауза, возврат.
// Запуск по click, а не по pointerdown, поэтому прокрутка страницы пальцем по карточкам их не мигает.
export const TOUCH_PULSE_MS = 850;

export function useTouchPulse() {
  const [pulsing, setPulsing] = useState(false);
  const pointerType = useRef('');
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const onPointerDown = event => { pointerType.current = event.pointerType; };
  // Возвращает true, если нажатие было пальцем или стилусом и дуга запущена.
  const pulse = () => {
    const touch = pointerType.current === 'touch' || pointerType.current === 'pen';
    pointerType.current = '';
    if (!touch) return false;
    clearTimeout(timer.current);
    setPulsing(true);
    timer.current = setTimeout(() => setPulsing(false), TOUCH_PULSE_MS);
    return true;
  };
  return { pulsing, onPointerDown, pulse };
}
