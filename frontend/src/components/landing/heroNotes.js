import { COURSE_TRACKS } from '../../config/courses.js';

// Плашки на видео первого экрана. Каждая история показывает их на своём языке, как уведомления из кабинета:
// испанский, немецкий, английский, снова испанский (или немецкий на испанском сайте) и в конце — язык сайта.
// На русском сайте: «Разговор» ES, «Учёба» DE, «Работа» EN, «Домашка» ES, «Университет» RU.
const B1_LESSONS = COURSE_TRACKS.find(track => track.id === 'b1').lessons;

const NOTES = {
  ru: {
    talk: [['Привет! Как дела?', 'Разговорная практика'], ['Сообщение преподавателя', 'Отличное произношение!']],
    study: [['Новая тема', 'Present Perfect'], ['Карточки для повторения', '24 новых слова']],
    work: [['Урок в календаре', 'Вторник, 10:00'], ['Деловой английский', 'Звонок с клиентом']],
    homework: [['Задание отправлено', 'Английский A2'], ['Проверено', 'Есть комментарий преподавателя']],
    campus: [['Новый уровень', 'A2 → B1'], ['Курс B1', `${B1_LESSONS} уроков`]],
  },
  es: {
    talk: [['¡Hola! ¿Qué tal?', 'Práctica oral'], ['Mensaje de tu profesora', '¡Muy buena pronunciación!']],
    study: [['Tema nuevo', 'Pretérito indefinido'], ['Tarjetas de repaso', '24 palabras nuevas']],
    work: [['Clase en el calendario', 'Martes, 10:00'], ['Español de negocios', 'Llamada con un cliente']],
    homework: [['Tarea enviada', 'Español A2'], ['Corregida', 'Tu profesora dejó un comentario']],
    campus: [['¡Nuevo nivel!', 'A2 → B1'], ['Curso B1', `${B1_LESSONS} clases`]],
  },
  de: {
    talk: [['Hallo! Wie geht’s?', 'Sprechpraxis'], ['Nachricht deiner Lehrerin', 'Super ausgesprochen!']],
    study: [['Neues Thema', 'Perfekt mit haben und sein'], ['Karteikarten', '24 neue Wörter']],
    work: [['Stunde im Kalender', 'Dienstag, 10:00'], ['Business-Deutsch', 'Kundentelefonat']],
    homework: [['Hausaufgabe abgegeben', 'Deutsch A2'], ['Korrigiert', 'Kommentar deiner Lehrerin']],
    campus: [['Neues Niveau', 'A2 → B1'], ['Kurs B1', `${B1_LESSONS} Stunden`]],
  },
  en: {
    talk: [['Hi! How are you?', 'Speaking practice'], ['Message from your teacher', 'Great pronunciation!']],
    study: [['New topic', 'Present Perfect'], ['Flashcards to review', '24 new words']],
    work: [['Lesson booked', 'Tuesday, 10:00'], ['Business English', 'Client call']],
    homework: [['Homework sent', 'English A2'], ['Checked', 'Your teacher left a comment']],
    campus: [['New level', 'A2 → B1'], ['B1 course', `${B1_LESSONS} lessons`]],
  },
};

// Порядок языков по пяти историям: соседние истории не повторяют язык, последняя — на языке сайта.
function noteLanguages(siteLanguage) {
  return ['es', 'de', 'en', siteLanguage === 'es' ? 'de' : 'es', siteLanguage];
}

// Язык и две плашки для истории под номером index.
export function storyNotes(storyId, index, siteLanguage) {
  const order = noteLanguages(NOTES[siteLanguage] ? siteLanguage : 'en');
  const code = order[index % order.length];
  return { code, notes: NOTES[code][storyId] };
}
