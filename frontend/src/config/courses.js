// Курсы по языкам. ЗАГЛУШКИ: программы, цены и сроки — пример, уточнить перед запуском.
export const COURSE_LANGUAGES = ['english', 'german', 'spanish'];

// Курс уровня = две его части: A1 → A1.1 + A1.2 и т.д. Уроки — средние по немецкому и английскому.
// 2 урока в неделю: months — примерный срок. pricePerLesson: null — цена уточняется, курс не продаётся.
export const COURSE_TRACKS = [
  { id: 'a1', level: 'A1', from: 'A1.1', to: 'A1.2', goal: 'courses.goalA1', lessons: 32, months: 4 },
  { id: 'a2', level: 'A2', from: 'A2.1', to: 'A2.2', goal: 'courses.goalA2', lessons: 32, months: 4 },
  { id: 'b1', level: 'B1', from: 'B1.1', to: 'B1.2', goal: 'courses.goalB1', lessons: 46, months: '≈ 6' },
  { id: 'b2', level: 'B2', from: 'B2.1', to: 'B2.2', goal: 'courses.goalB2', lessons: 54, months: '≈ 7', pricePerLesson: null },
  { id: 'c1', level: 'C1', from: 'C1.1', to: 'C1.2', goal: 'courses.goalC1', lessons: 74, months: '≈ 9', pricePerLesson: null },
];
// «A1 → A1.1 + A1.2»
export const trackRange = track => `${track.level} → ${track.from} + ${track.to}`;

// Форматы занятий вдвоём и в группе: цена — с одного человека за урок.
export const COURSE_FORMATS = [
  { id: 'pair', title: 'courses.pairTitle', copy: 'courses.pairCopy', people: '2', pricePerPerson: 15 },
  { id: 'group', title: 'courses.groupTitle', copy: 'courses.groupCopy', people: '3+', pricePerPerson: 12.99 },
];

// Формат одного курса. Урок — 60 минут, а не 45, как у большинства школ.
export const COURSE_PLAN = {
  lessons: 16,
  minutes: 60,
  perWeek: 2,
  months: 2,
  pricePerLesson: 20,
  currency: 'EUR',
};

// Курс для формы записи (/register?course=german&track=a1 или &format=pair). null — курс не продаётся
// (например, B2 и C1, пока не определена цена). Окончательную цену всё равно задаёт сервер.
export function findSiteCourse(language, { track, format } = {}) {
  if (!COURSE_LANGUAGES.includes(language)) return null;
  if (track && !format) {
    const item = COURSE_TRACKS.find(entry => entry.id === track);
    const plan = item && { ...COURSE_PLAN, ...item };
    if (!plan || plan.lessons == null || plan.pricePerLesson == null) return null;
    return { language, track, range: trackRange(item), lessons: plan.lessons, price: plan.lessons * plan.pricePerLesson };
  }
  if (format && !track) {
    const item = COURSE_FORMATS.find(entry => entry.id === format);
    if (!item) return null;
    return { language, format, title: item.title, lessons: COURSE_PLAN.lessons, price: Math.round(COURSE_PLAN.lessons * item.pricePerPerson * 100) / 100 };
  }
  return null;
}
