import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider.jsx';
import { WORD_CLOCKS } from './word-clock-languages.js';

// Часы из слов на языке сайта: время с шагом 5 минут («IT IS TWENTY FIVE PAST TEN», «ES IST FÜNF NACH ZEHN»,
// «SON LAS DIEZ Y CINCO», «ДЕСЯТЬ ЧАСОВ ПЯТЬ МИНУТ»), точки под сеткой досчитывают минуты между шагами.
// Время — местное, как на устройстве.
function litCells(clock, date) {
  const step = Math.floor(date.getMinutes() / 5) * 5;
  const cells = new Set();
  clock.phrase(date.getHours(), step).forEach(word => {
    const [row, start, length] = clock.words[word];
    for (let i = 0; i < length; i++) cells.add(`${row}:${start + i}`);
  });
  return cells;
}

function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer;
    // Обновляемся ровно на смене минуты, а не по таймеру каждую секунду.
    const schedule = () => {
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(schedule, 60000 - current.getSeconds() * 1000 - current.getMilliseconds() + 50);
    };
    timer = window.setTimeout(schedule, 60000 - now.getSeconds() * 1000 - now.getMilliseconds() + 50);
    // Вкладка могла спать — после возвращения сразу показываем верное время.
    const onVisible = () => { if (!document.hidden) { window.clearTimeout(timer); schedule(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return now;
}

export function WordClock() {
  const { language } = useI18n();
  const now = useMinuteClock();
  const minuteKey = `${now.getHours()}:${now.getMinutes()}`;
  const clock = WORD_CLOCKS[language] || WORD_CLOCKS.en;
  const lit = useMemo(() => litCells(clock, now), [clock, minuteKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const extraMinutes = now.getMinutes() % 5;
  const spoken = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(now);

  return (
    <figure className="word-clock" role="img" aria-label={spoken} lang={language} style={{ '--cols': [...clock.grid[0]].length }}>
      <div className="word-clock-grid" aria-hidden="true">
        {clock.grid.map((row, rowIndex) => [...row].map((letter, column) => (
          <span key={`${rowIndex}:${column}`} className={lit.has(`${rowIndex}:${column}`) ? 'is-lit' : undefined}>{letter}</span>
        )))}
      </div>
      <div className="word-clock-dots" aria-hidden="true">
        {[1, 2, 3, 4].map(dot => <i key={dot} className={dot <= extraMinutes ? 'is-lit' : undefined} />)}
      </div>
    </figure>
  );
}
