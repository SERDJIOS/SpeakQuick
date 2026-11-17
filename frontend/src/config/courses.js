// Курсы по языкам. ЗАГЛУШКИ: программы, цены и сроки — пример, уточнить перед запуском.
export const COURSE_LANGUAGES = ['english', 'german', 'spanish'];

// Ступени курса: учебник каждого уровня разделён на две части — A1 → A1.2 и т.д.
// lessons / months у ступени переопределяют общий формат из COURSE_PLAN.
export const COURSE_TRACKS = [
  { id: 'a1', from: 'A1', to: 'A1.2', goal: 'courses.goalA1' },
  { id: 'a2', from: 'A2', to: 'A2.2', goal: 'courses.goalA2' },
  { id: 'b1', from: 'B1', to: 'B1.2', goal: 'courses.goalB1', lessons: 24, months: 3 },
  // B2: примерно полгода; количество уроков и цена уточняются (null — не показывать).
  { id: 'b2', from: 'B2', to: 'B2.2', goal: 'courses.goalB2', lessons: null, months: '≈ 6', pricePerLesson: null },
];

// Форматы занятий вдвоём и в группе: цена — с одного человека за урок.
export const COURSE_FORMATS = [
  { id: 'pair', title: 'courses.pairTitle', copy: 'courses.pairCopy', people: '2', pricePerPerson: 15 },
  { id: 'group', title: 'courses.groupTitle', copy: 'courses.groupCopy', people: '3+', pricePerPerson: 12 },
];

// Формат одного курса. Урок — 60 минут, а не 45, как у большинства школ.
export const COURSE_PLAN = {
  lessons: 16,
  minutes: 60,
  perWeek: 2,
  months: 2,
  pricePerLesson: 22,
  currency: 'EUR',
};

// Курс для формы записи (/register?course=german&track=a1 или &format=pair). null — курс не продаётся
// (например, B2, пока не определены уроки и цена). Окончательную цену всё равно задаёт сервер.
export function findSiteCourse(language, { track, format } = {}) {
  if (!COURSE_LANGUAGES.includes(language)) return null;
  if (track && !format) {
    const item = COURSE_TRACKS.find(entry => entry.id === track);
    const plan = item && { ...COURSE_PLAN, ...item };
    if (!plan || plan.lessons == null || plan.pricePerLesson == null) return null;
    return { language, track, range: `${item.from} → ${item.to}`, lessons: plan.lessons, price: plan.lessons * plan.pricePerLesson };
  }
  if (format && !track) {
    const item = COURSE_FORMATS.find(entry => entry.id === format);
    if (!item) return null;
    return { language, format, title: item.title, lessons: COURSE_PLAN.lessons, price: COURSE_PLAN.lessons * item.pricePerPerson };
  }
  return null;
}
