// Два одинаковых потока в колонке дают бесшовный дождь без таймеров и перерисовок React.
const characters = Array.from('语言学习世界你好朋友交流未来知识文化山水日月星海春风梦想');

export function MenuCharacterRain() {
  return (
    <div className="menu-character-rain" aria-hidden="true">
      {Array.from({ length: 12 }, (_, column) => {
        const text = Array.from({ length: 22 }, (_, row) => characters[(column * 7 + row * 3) % characters.length]).join('');
        return (
          <div className="menu-rain-column" key={column} style={{ left: `${column * 8.8 - 2}%` }}>
            <div className="menu-rain-track" style={{ animationDuration: `${18 + column % 5 * 4}s`, animationDelay: `${-column * 3.7}s` }}>
              <span>{text}</span>
              <span>{text}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
