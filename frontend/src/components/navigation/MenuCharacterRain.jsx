// Два одинаковых потока в колонке дают бесшовный дождь без таймеров и перерисовок React.
const characters = Array.from('语言学习世界你好朋友交流未来知识文化山水日月星海春风梦想');

// step — шаг между колонками в пикселях: в карточках колонки не сближаются на узких экранах
// (в узкой карточке их просто видно меньше). Без step колонки растянуты по ширине в процентах (меню).
// seed даёт каждой карточке свой узор и свою фазу, чтобы соседние карточки не повторяли друг друга.
export function MenuCharacterRain({ step, columns = 12, seed = 0 }) {
  return (
    <div className="menu-character-rain" aria-hidden="true">
      {Array.from({ length: columns }, (_, column) => {
        const text = Array.from({ length: 22 }, (_, row) => characters[(column * 7 + row * 3 + seed * 5) % characters.length]).join('');
        return (
          <div className="menu-rain-column" key={column} style={{ left: step ? `${column * step - 4}px` : `${column * 8.8 - 2}%` }}>
            <div className="menu-rain-track" style={{ animationDuration: `${18 + (column + seed) % 5 * 4}s`, animationDelay: `${-(column * 3.7 + seed * 2.3)}s` }}>
              <span>{text}</span>
              <span>{text}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
