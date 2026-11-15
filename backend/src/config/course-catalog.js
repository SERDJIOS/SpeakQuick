// Каталог курсов живёт на сервере: цену абонемента определяет он, а не браузер покупателя.
export const COURSE_LANGUAGES = ['english', 'german', 'spanish'];
export const COURSE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const PLAN_SIZES = [10, 20, 30];
export const CATALOG_CURRENCY = 'EUR';
// Пробный урок: один урок со скидкой 50% от обычных 22 € за урок.
export const TRIAL_LESSON_PRICE = 11;
const PRICE_PER_LESSON = { A1: 30, A2: 30, B1: 32, B2: 32, C1: 35 };

const plansFor = level => PLAN_SIZES.map(lessons => ({
  lessons, price: lessons * PRICE_PER_LESSON[level], currency: CATALOG_CURRENCY,
}));

export function getCatalog() {
  return {
    currency: CATALOG_CURRENCY,
    courses: COURSE_LEVELS.flatMap(level => COURSE_LANGUAGES.map(language => ({ language, level, plans: plansFor(level) }))),
  };
}

export function findPlan(language, level, lessons) {
  if (!COURSE_LANGUAGES.includes(language) || !COURSE_LEVELS.includes(level)) return null;
  return plansFor(level).find(plan => plan.lessons === lessons) || null;
}
