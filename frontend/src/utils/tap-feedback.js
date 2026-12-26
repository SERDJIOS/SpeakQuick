// На телефоне нет наведения курсором. Касание включает ту же анимацию, что и наведение мышью:
// зелёные кнопки плавно меняют цвет, цифры мини-календаря вырастают и зеленеют.
// Класс is-tapped держится, пока анимация успевает отыграть, и снимается сам.
const TAP_TARGETS = [
  '.button.primary', '.button-dark', '.landing-hero .button-light', '.trial-offer-cta', '.balance-pay',
  '.schedule-add', '.assignment-send', '.hw-create', '.people-accept', '.hd-btn.is-primary', '.calendar-card-day', '.student-path-button', '.fp-btn.is-close', '.workspace-panel-close',
  '.hero-stories .button.secondary',
].join(', ');
const TAP_MS = 650;

export function installTapFeedback(root = document) {
  const timers = new WeakMap();
  root.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') return;
    const target = event.target instanceof Element ? event.target.closest(TAP_TARGETS) : null;
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
    clearTimeout(timers.get(target));
    target.classList.add('is-tapped');
    timers.set(target, setTimeout(() => target.classList.remove('is-tapped'), TAP_MS));
  }, { passive: true });
}
