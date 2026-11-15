// Страница «Твой преподаватель». Пустые поля просто не показываются.
// В тексте **так** выделяются главные моменты — они подсвечиваются зелёным.
export const tutor = {
  name: 'Ecaterina Temnicova',
  photo: '/images/tutor/teacher.jpg',
  // Ссылка на YouTube или файл '/videos/intro.mp4'.
  video: null,
  // Связь с преподавателем в Telegram. Заглушка: замените на ссылку вида 'https://t.me/username'.
  telegram: 'https://t.me/',
  // Языки, которые ведёт преподаватель: 'english', 'german', 'spanish'.
  languages: [],
  // Цифры под заголовком: значение (число форматируется по языку сайта) + ключ подписи.
  // count — число «набегает» при открытии страницы за duration мс.
  stats: [
    { value: 4, suffix: '+', label: 'tutor.statYears', count: true, duration: 2600 },
    { value: 2000, suffix: '+', label: 'tutor.statLessons', count: true, duration: 2000 },
    { value: '3', label: 'tutor.statCountries' },
    { value: 'DaF/DaZ', label: 'tutor.statQualification' },
  ],
  lead: {
    ru: 'Преподаватель языков с международным опытом: Великобритания, Германия и Молдова.',
    en: 'Language teacher with international experience in the United Kingdom, Germany and Moldova.',
    de: 'Sprachlehrkraft mit internationaler Erfahrung in Großbritannien, Deutschland und Moldau.',
    es: 'Profesora de idiomas con experiencia internacional en Reino Unido, Alemania y Moldavia.',
  },
  story: {
    ru: [
      'Я преподаю языки **более четырёх лет**, за плечами — **более 2 000 уроков**. Мой опыт преподавания международный: **Великобритания, Германия и Молдова**, ученики разного возраста, опыта и уровня языка.',
      'Сейчас завершаю **бакалавриат по интегративной лингвистике** в **Университете имени Генриха Гейне в Дюссельдорфе** и имею дополнительную квалификацию по **преподаванию немецкого как иностранного и второго языка (DaF/DaZ)**.',
      'Я сочетаю академические знания с практикой преподавания, чтобы уроки были **живыми, структурированными и персональными** — и помогали ученикам **обрести уверенность** и достичь своих целей в языке. Также готовлю к международным экзаменам: **IELTS**, **Goethe-Zertifikat**, **TestDaF** и **DELE**.',
    ],
    en: [
      'I am a language teacher with **over four years of experience** and **more than 2,000 lessons** delivered. I have gained international teaching experience in **the United Kingdom, Germany and Moldova**, working with students of different ages, backgrounds and language levels.',
      "I am completing a **Bachelor's degree in Integrative Linguistics** at **Heinrich Heine University Düsseldorf** and have an additional qualification in **Teaching German as a Foreign and Second Language (DaF/DaZ)**.",
      'I combine my academic knowledge with practical teaching experience to create **engaging, structured and personalised lessons** that help students **build confidence** and achieve their language goals. I also prepare students for international exams: **IELTS**, **Goethe-Zertifikat**, **TestDaF** and **DELE**.',
    ],
    de: [
      'Ich unterrichte seit **über vier Jahren** Sprachen und habe **mehr als 2.000 Unterrichtsstunden** gegeben. Internationale Lehrerfahrung habe ich in **Großbritannien, Deutschland und Moldau** gesammelt – mit Lernenden unterschiedlichen Alters, Hintergrunds und Sprachniveaus.',
      'Derzeit schließe ich meinen **Bachelor in Integrativer Linguistik** an der **Heinrich-Heine-Universität Düsseldorf** ab und habe eine Zusatzqualifikation in **Deutsch als Fremd- und Zweitsprache (DaF/DaZ)**.',
      'Ich verbinde wissenschaftliches Wissen mit praktischer Unterrichtserfahrung und gestalte **abwechslungsreiche, strukturierte und individuelle Stunden**, die Lernenden helfen, **Selbstvertrauen aufzubauen** und ihre Sprachziele zu erreichen. Außerdem bereite ich auf internationale Prüfungen vor: **IELTS**, **Goethe-Zertifikat**, **TestDaF** und **DELE**.',
    ],
    es: [
      'Enseño idiomas desde hace **más de cuatro años** y he impartido **más de 2.000 clases**. Tengo experiencia docente internacional en **Reino Unido, Alemania y Moldavia**, con alumnos de distintas edades, perfiles y niveles.',
      'Estoy terminando el **grado en Lingüística Integrativa** en la **Universidad Heinrich Heine de Düsseldorf** y tengo una cualificación adicional en **enseñanza del alemán como lengua extranjera y segunda lengua (DaF/DaZ)**.',
      'Combino el conocimiento académico con la experiencia práctica para crear **clases dinámicas, estructuradas y personalizadas** que ayudan a los alumnos a **ganar confianza** y alcanzar sus objetivos. También preparo para exámenes internacionales: **IELTS**, **Goethe-Zertifikat**, **TestDaF** y **DELE**.',
    ],
  },
};
