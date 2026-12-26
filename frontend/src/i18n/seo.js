import { legalTexts } from './legal.js';

// Заголовок вкладки и описание для поиска на каждом языке. Только факты, которые есть на сайте:
// языки, уровни A1–C1, уроки по 60 минут, форматы, пробный урок −50%, данные преподавателя.
const BRAND = 'SpeakQuick';

const home = {
  ru: ['SpeakQuick — онлайн-уроки английского, немецкого и испанского',
    'Английский, немецкий и испанский онлайн с преподавателем: индивидуальные, парные и групповые уроки от A1 до C1. Урок 60 минут, пробное занятие со скидкой 50%.'],
  en: ['SpeakQuick — online English, German and Spanish lessons',
    'Learn English, German and Spanish online with a teacher: one-to-one, pair and group lessons from A1 to C1. 60-minute lessons, trial lesson 50% off.'],
  de: ['SpeakQuick — Deutsch, Englisch und Spanisch online lernen',
    'Deutsch, Englisch und Spanisch online lernen mit Lehrerin: Einzel-, Paar- und Gruppenunterricht von A1 bis C1. Stunden à 60 Minuten, Probestunde mit 50 % Rabatt.'],
  es: ['SpeakQuick — clases online de inglés, alemán y español',
    'Aprende inglés, alemán y español online con profesora: clases individuales, en pareja y en grupo de A1 a C1. Clases de 60 minutos, clase de prueba con 50 % de descuento.'],
};

const tutor = {
  ru: ['Преподаватель Ecaterina Temnicova — SpeakQuick',
    'Более 4 лет преподавания и 2 000+ уроков, квалификация DaF/DaZ. Английский, немецкий и испанский онлайн, подготовка к IELTS, Goethe-Zertifikat, TestDaF и DELE.'],
  en: ['Teacher Ecaterina Temnicova — SpeakQuick',
    'Over 4 years of teaching and 2,000+ lessons, DaF/DaZ qualification. English, German and Spanish online, preparation for IELTS, Goethe-Zertifikat, TestDaF and DELE.'],
  de: ['Lehrerin Ecaterina Temnicova — SpeakQuick',
    'Über 4 Jahre Unterrichtserfahrung und mehr als 2.000 Stunden, Zusatzqualifikation DaF/DaZ. Deutsch, Englisch und Spanisch online, Vorbereitung auf IELTS, Goethe-Zertifikat, TestDaF und DELE.'],
  es: ['Profesora Ecaterina Temnicova — SpeakQuick',
    'Más de 4 años enseñando y más de 2000 clases, cualificación DaF/DaZ. Inglés, alemán y español online, preparación para IELTS, Goethe-Zertifikat, TestDaF y DELE.'],
};

// Курсы: название языка в нужной форме для каждого языка сайта.
const courseNames = {
  ru: { english: ['Английский', 'английского'], german: ['Немецкий', 'немецкого'], spanish: ['Испанский', 'испанского'] },
  en: { english: ['English', 'English'], german: ['German', 'German'], spanish: ['Spanish', 'Spanish'] },
  de: { english: ['Englisch', 'Englischkurse'], german: ['Deutsch', 'Deutschkurse'], spanish: ['Spanisch', 'Spanischkurse'] },
  es: { english: ['inglés', 'inglés'], german: ['alemán', 'alemán'], spanish: ['español', 'español'] },
};

const course = {
  ru: ([name, of]) => [`${name} онлайн с преподавателем — курсы A1–C1 | ${BRAND}`,
    `Курсы ${of} от A1 до C1: живые онлайн-уроки по 60 минут — индивидуально, вдвоём или в группе. Пробный урок со скидкой 50%.`],
  en: ([name]) => [`${name} lessons online — A1 to C1 courses | ${BRAND}`,
    `${name} courses from A1 to C1: live 60-minute online lessons with a teacher — one-to-one, in pairs or in a group. Trial lesson 50% off.`],
  de: ([name, courses]) => [`${name} online lernen — Kurse A1 bis C1 | ${BRAND}`,
    `${courses} von A1 bis C1: Live-Onlineunterricht mit Lehrerin, 60 Minuten pro Stunde — einzeln, zu zweit oder in der Gruppe. Probestunde mit 50 % Rabatt.`],
  es: ([name]) => [`Clases de ${name} online — cursos de A1 a C1 | ${BRAND}`,
    `Cursos de ${name} de A1 a C1: clases en directo online de 60 minutos con profesora — individuales, en pareja o en grupo. Clase de prueba con 50 % de descuento.`],
};

// Кабинеты, восстановление пароля и несуществующие адреса в поиск не попадают.
const PRIVATE = /^\/(student|teacher|forgot-password|reset-password)(\/|$)/;

// path — адрес страницы без языка ('/tutor'); t — переводчик текущего языка.
export function pageSeo(path, language, t) {
  const courseMatch = /^\/courses\/(english|german|spanish)$/.exec(path);
  let entry = null;
  if (path === '/') entry = home[language];
  else if (path === '/tutor') entry = tutor[language];
  else if (courseMatch) entry = course[language](courseNames[language][courseMatch[1]]);
  else if (path === '/privacy' || path === '/cookies') {
    const doc = legalTexts[language][path.slice(1)];
    entry = [`${doc.title} — ${BRAND}`, home[language][1]];
  } else if (path === '/login') entry = [`${t('header.login')} — ${BRAND}`, home[language][1]];
  else if (path === '/register') entry = [`${t('auth.register')} — ${BRAND}`, home[language][1]];

  if (entry) return { title: entry[0], description: entry[1], indexable: true };
  return { title: PRIVATE.test(path) ? BRAND : `${t('route.notFound')} — ${BRAND}`, description: home[language][1], indexable: false };
}

export const OG_LOCALES = { ru: 'ru_RU', en: 'en_GB', de: 'de_DE', es: 'es_ES' };
