// Каталог курсов живёт на сервере: цену абонемента определяет он, а не браузер покупателя.
// Совпадает со страницами курсов на сайте (frontend/src/config/courses.js).
export const COURSE_LANGUAGES = ['english', 'german', 'spanish'];
export const COURSE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const CATALOG_CURRENCY = 'EUR';
// Пробный урок: один урок со скидкой 50% от обычных 20 € за урок.
export const TRIAL_LESSON_PRICE = 10;

// Индивидуальные курсы по уровням: обе части уровня (A1.1 и A1.2). B2 и C1 не продаются, пока не определена цена.
export const COURSE_TRACKS = {
  a1: { level: 'A1', range: 'A1 → A1.1 + A1.2', lessons: 32, pricePerLesson: 20 },
  a2: { level: 'A2', range: 'A2 → A2.1 + A2.2', lessons: 32, pricePerLesson: 20 },
  b1: { level: 'B1', range: 'B1 → B1.1 + B1.2', lessons: 46, pricePerLesson: 20 },
};
// Занятия вдвоём и в группе: цена с одного человека за урок, курс — 16 уроков.
export const COURSE_FORMATS = {
  pair: { lessons: 16, pricePerLesson: 15 },
  group: { lessons: 16, pricePerLesson: 12.99 },
};

export function getCatalog() {
  return { currency: CATALOG_CURRENCY, languages: COURSE_LANGUAGES, tracks: COURSE_TRACKS, formats: COURSE_FORMATS };
}

// Курс из запроса: язык и либо ступень (track), либо формат (format). null — такого курса нет в продаже.
export function findCourse(language, { track, format } = {}) {
  if (!COURSE_LANGUAGES.includes(language)) return null;
  const option = track ? COURSE_TRACKS[track] : format ? COURSE_FORMATS[format] : null;
  if (!option || (track && format)) return null;
  return {
    lessons: option.lessons,
    // Цена может быть с центами (12,99 €): сумму курса округляем до центов.
    price: Math.round(option.lessons * option.pricePerLesson * 100) / 100,
    currency: CATALOG_CURRENCY,
    course: track ? { language, level: option.level, track } : { language, format },
  };
}
