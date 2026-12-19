// Тексты уведомлений (они же письма) на языке получателя.
// Язык и часовой пояс берутся из профиля: сайт сохраняет их, когда человек заходит в кабинет.
export const NOTIFICATION_LOCALES = ['en', 'de', 'es', 'ru'];
export const DEFAULT_TIME_ZONE = 'Europe/Chisinau';

// Учитель по умолчанию получает письма на русском, ученик — на английском, пока сайт не сообщил его язык.
export function recipientLocale(user) {
  if (NOTIFICATION_LOCALES.includes(user?.locale)) return user.locale;
  return user?.role === 'student' ? 'en' : 'ru';
}

export function isValidTimeZone(value) {
  if (typeof value !== 'string' || !value || value.length > 64) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}

const LESSON_WORDS = {
  en: { one: 'lesson', other: 'lessons' },
  de: { one: 'Lektion', other: 'Lektionen' },
  es: { one: 'clase', other: 'clases' },
  ru: { one: 'урок', few: 'урока', many: 'уроков', other: 'урока' },
};
const lessons = (locale, count) => `${count} ${LESSON_WORDS[locale][new Intl.PluralRules(locale).select(count)] || LESSON_WORDS[locale].other}`;
const money = (locale, amount, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
// Дата и время урока — по часам получателя, с поясом, чтобы не было путаницы.
const when = (locale, date, timeZone) => new Intl.DateTimeFormat(locale, {
  weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  timeZone: isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE, timeZoneName: 'short',
}).format(new Date(date));

const TEXTS = {
  en: {
    assigned: v => v.classwork
      ? ['New classwork', `Your teacher ${v.teacher} sent you classwork: "${v.title}".`]
      : ['New homework', `Your teacher ${v.teacher} sent you homework: "${v.title}".`],
    submitted: v => ['Homework answer', `${v.student} submitted an answer to "${v.title}".`],
    reviewed: v => ['Homework reviewed', `${v.teacher} reviewed "${v.title}". Open it to see the feedback.`],
    homework_updated: v => [v.classwork ? 'Classwork updated' : 'Homework updated', `${v.teacher} updated "${v.title}". Open it to see the changes.`],
    material_shared: v => ['New material', `${v.teacher} shared "${v.title}".`],
    lesson_scheduled: v => ['New lesson scheduled', `${v.teacher} scheduled a lesson: ${v.when}, ${v.minutes} min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_cancelled: v => ['Lesson cancelled', `The lesson on ${v.when} has been cancelled.`],
    lesson_completed: v => ['Lesson completed', `The lesson on ${v.when} has been marked as completed.`],
    lesson_updated: v => [v.moved ? 'Lesson rescheduled' : 'Lesson updated', `${v.teacher} ${v.moved ? 'moved the lesson to' : 'updated the lesson on'} ${v.when}, ${v.minutes} min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_missed: v => ['Lesson counted as held', `You did not attend the lesson on ${v.when}. It counts as held and was taken from your package.`],
    student_linked: v => ['You have a teacher', `${v.teacher} added you to their SpeakQuick workspace. Lessons, homework and materials will appear in your workspace.`],
    package_added: v => v.paid
      ? ['Lesson package added', `${v.teacher} added a paid package: ${v.lessons}, ${v.price}.`]
      : ['New lesson package', `${v.teacher} added a package: ${v.lessons}, ${v.price}. It is awaiting payment.`],
    payment_confirmed: v => ['Payment received', `Payment for ${v.lessons} (${v.price}) has been confirmed. Thank you!`],
    student_registered: v => ['New student registered', `${v.student} (${v.email}) created an account. Open Students / Groups and press Add to accept the request.`],
  },
  de: {
    assigned: v => v.classwork
      ? ['Neue Unterrichtsaufgabe', `Deine Lehrkraft ${v.teacher} hat dir eine Unterrichtsaufgabe geschickt: „${v.title}“.`]
      : ['Neue Hausaufgabe', `Deine Lehrkraft ${v.teacher} hat dir eine Hausaufgabe geschickt: „${v.title}“.`],
    submitted: v => ['Antwort auf Aufgabe', `${v.student} hat eine Antwort auf „${v.title}“ abgegeben.`],
    reviewed: v => ['Aufgabe geprüft', `${v.teacher} hat „${v.title}“ geprüft. Öffne sie, um das Feedback zu sehen.`],
    homework_updated: v => [v.classwork ? 'Klassenarbeit geändert' : 'Hausaufgabe geändert', `${v.teacher} hat „${v.title}“ geändert. Öffne sie, um die Änderungen zu sehen.`],
    material_shared: v => ['Neues Material', `${v.teacher} hat „${v.title}“ geteilt.`],
    lesson_scheduled: v => ['Neue Lektion geplant', `${v.teacher} hat eine Lektion geplant: ${v.when}, ${v.minutes} Min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_cancelled: v => ['Lektion abgesagt', `Die Lektion am ${v.when} wurde abgesagt.`],
    lesson_completed: v => ['Lektion abgeschlossen', `Die Lektion am ${v.when} wurde als abgeschlossen markiert.`],
    lesson_updated: v => [v.moved ? 'Lektion verschoben' : 'Lektion geändert', `${v.teacher} hat die Lektion ${v.moved ? 'verschoben auf' : 'geändert:'} ${v.when}, ${v.minutes} Min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_missed: v => ['Lektion als gehalten gezählt', `Du warst bei der Lektion am ${v.when} nicht da. Sie zählt als gehalten und wurde vom Paket abgezogen.`],
    student_linked: v => ['Du hast eine Lehrkraft', `${v.teacher} hat dich zum SpeakQuick-Lernbereich hinzugefügt. Lektionen, Aufgaben und Materialien erscheinen in deinem Lernbereich.`],
    package_added: v => v.paid
      ? ['Lektionspaket hinzugefügt', `${v.teacher} hat ein bezahltes Paket hinzugefügt: ${v.lessons}, ${v.price}.`]
      : ['Neues Lektionspaket', `${v.teacher} hat ein Paket hinzugefügt: ${v.lessons}, ${v.price}. Zahlung ausstehend.`],
    payment_confirmed: v => ['Zahlung erhalten', `Die Zahlung für ${v.lessons} (${v.price}) wurde bestätigt. Vielen Dank!`],
    student_registered: v => ['Neue Anmeldung', `${v.student} (${v.email}) hat ein Konto erstellt. Öffne „Schüler / Gruppen“ und tippe auf „Hinzufügen“, um die Anfrage anzunehmen.`],
  },
  es: {
    assigned: v => v.classwork
      ? ['Nuevo trabajo de clase', `Tu profesor/a ${v.teacher} te envió un trabajo de clase: «${v.title}».`]
      : ['Nueva tarea', `Tu profesor/a ${v.teacher} te envió una tarea: «${v.title}».`],
    submitted: v => ['Respuesta a la tarea', `${v.student} envió una respuesta a «${v.title}».`],
    reviewed: v => ['Tarea revisada', `${v.teacher} revisó «${v.title}». Ábrela para ver los comentarios.`],
    homework_updated: v => [v.classwork ? 'Trabajo de clase modificado' : 'Tarea modificada', `${v.teacher} modificó «${v.title}». Ábrela para ver los cambios.`],
    material_shared: v => ['Nuevo material', `${v.teacher} compartió «${v.title}».`],
    lesson_scheduled: v => ['Nueva clase programada', `${v.teacher} programó una clase: ${v.when}, ${v.minutes} min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_cancelled: v => ['Clase cancelada', `La clase del ${v.when} ha sido cancelada.`],
    lesson_completed: v => ['Clase completada', `La clase del ${v.when} se ha marcado como completada.`],
    lesson_updated: v => [v.moved ? 'Clase reprogramada' : 'Clase modificada', `${v.teacher} ${v.moved ? 'movió la clase al' : 'modificó la clase del'} ${v.when}, ${v.minutes} min.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_missed: v => ['Clase contada como impartida', `No asististe a la clase del ${v.when}. Cuenta como impartida y se descontó de tu bono.`],
    student_linked: v => ['Ya tienes profesor', `${v.teacher} te añadió a su espacio de SpeakQuick. Las clases, tareas y materiales aparecerán en tu espacio.`],
    package_added: v => v.paid
      ? ['Paquete de clases añadido', `${v.teacher} añadió un paquete pagado: ${v.lessons}, ${v.price}.`]
      : ['Nuevo paquete de clases', `${v.teacher} añadió un paquete: ${v.lessons}, ${v.price}. Pendiente de pago.`],
    payment_confirmed: v => ['Pago recibido', `Se confirmó el pago de ${v.lessons} (${v.price}). ¡Gracias!`],
    student_registered: v => ['Nuevo estudiante', `${v.student} (${v.email}) creó una cuenta. Abre «Estudiantes / Grupos» y pulsa «Añadir» para aceptar la solicitud.`],
  },
  ru: {
    assigned: v => v.classwork
      ? ['Новая классная работа', `Вам пришла классная работа от преподавателя ${v.teacher}: «${v.title}».`]
      : ['Новое домашнее задание', `Вам пришло домашнее задание от преподавателя ${v.teacher}: «${v.title}».`],
    submitted: v => ['Ответ на задание', `${v.student} отправил(а) ответ на задание «${v.title}».`],
    reviewed: v => ['Задание проверено', `${v.teacher} проверил(а) задание «${v.title}». Откройте его, чтобы увидеть отзыв.`],
    homework_updated: v => [v.classwork ? 'Классная работа изменена' : 'Задание изменено', `${v.teacher} изменил(а) «${v.title}». Откройте, чтобы посмотреть изменения.`],
    material_shared: v => ['Новый материал', `${v.teacher}: новый материал «${v.title}».`],
    lesson_scheduled: v => ['Назначен урок', `${v.teacher} назначил(а) урок: ${v.when}, ${v.minutes} мин.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_cancelled: v => ['Урок отменён', `Урок ${v.when} отменён.`],
    lesson_completed: v => ['Урок проведён', `Урок ${v.when} отмечен как проведённый.`],
    lesson_updated: v => [v.moved ? 'Урок перенесён' : 'Урок изменён', `${v.teacher} ${v.moved ? 'перенёс(ла) урок на' : 'изменил(а) урок'} ${v.when}, ${v.minutes} мин.${v.zoomUrl ? ` Zoom: ${v.zoomUrl}` : ''}`],
    lesson_missed: v => ['Урок засчитан', `Вы не пришли на урок ${v.when}. Он засчитан как проведённый и списан с абонемента.`],
    student_linked: v => ['У вас есть преподаватель', `${v.teacher} добавил(а) вас в свой кабинет SpeakQuick. Уроки, задания и материалы будут появляться в вашем кабинете.`],
    package_added: v => v.paid
      ? ['Добавлен абонемент', `${v.teacher} добавил(а) оплаченный абонемент: ${v.lessons}, ${v.price}.`]
      : ['Новый абонемент', `${v.teacher} добавил(а) абонемент: ${v.lessons}, ${v.price}. Ждёт оплаты.`],
    payment_confirmed: v => ['Оплата получена', `Оплата за ${v.lessons} (${v.price}) подтверждена. Спасибо!`],
    student_registered: v => ['Новый ученик', `${v.student} (${v.email}) зарегистрировался(-ась) на сайте. Откройте «Ученики / Группы» и нажмите «Добавить» у заявки — ученик сразу появится в вашем списке.`],
  },
};

// values: имена, название, дата урока (lessonAt), число уроков и цена (lessonCount, amount, currency).
export function notificationText(type, recipient, values = {}) {
  const locale = recipientLocale(recipient);
  const vars = {
    ...values,
    ...(values.lessonAt ? { when: when(locale, values.lessonAt, recipient?.timeZone) } : {}),
    ...(values.lessonCount != null ? { lessons: lessons(locale, values.lessonCount) } : {}),
    ...(values.amount != null ? { price: money(locale, values.amount, values.currency || 'EUR') } : {}),
  };
  const [title, message] = TEXTS[locale][type](vars);
  return { title, message, locale };
}
