// Юридические тексты по законодательству Республики Молдова (Закон № 195/2024 о защите персональных данных).
// Хранятся отдельно от коротких подписей интерфейса: это связные документы, а не ключи.
// {operator} и {contact} подставляются из src/config/site.js.

const STORAGE_NAMES = ['speakquick_token', 'speakquick_privacy', 'speakquick-language', 'speakquick_purchase_intent'];

const ru = {
  updated: 'Редакция от {date}',
  operatorLabels: { name: 'Оператор', legalName: 'Юридическое лицо', idno: 'IDNO', address: 'Адрес', city: 'Город', email: 'Эл. почта', phone: 'Телефон' },
  contactEmail: 'по адресу {email}',
  contactFallback: 'через кабинет SpeakQuick или вашего преподавателя',
  storageColumns: { name: 'Название', place: 'Где хранится', purpose: 'Зачем', duration: 'Срок' },
  storageRows: [
    ['sessionStorage', 'Сессия входа в аккаунт', 'До выхода из аккаунта или закрытия вкладки'],
    ['localStorage', 'Ваш выбор в настройках cookies', '180 дней'],
    ['localStorage', 'Выбранный язык интерфейса', 'Пока вы не очистите данные браузера'],
    ['sessionStorage', 'Абонемент, выбранный до регистрации', 'До оформления заказа или закрытия вкладки'],
  ],
  privacy: {
    title: 'Политика конфиденциальности',
    intro: 'Как {operator} собирает, использует и защищает персональные данные учеников, родителей и преподавателей. Политика составлена в соответствии с Законом Республики Молдова № 195/2024 о защите персональных данных.',
    sections: [
      { title: 'Кто обрабатывает данные', kind: 'operator', paragraphs: ['Оператором персональных данных является {operator}. По любым вопросам о ваших данных свяжитесь с нами {contact}.'] },
      { title: 'Какие данные мы получаем', items: [
        'Аккаунт: имя, адрес эл. почты, роль (ученик или преподаватель) и пароль в виде хеша. Сам пароль мы не храним.',
        'Обучение: расписание уроков, домашние задания, ваши ответы, загруженные файлы (текст, аудио, видео) и отзывы преподавателя.',
        'Абонементы: выбранный курс, количество уроков, сумма и статус оплаты. Данные банковских карт сайт не получает: оплата проходит вне платформы.',
        'Технические данные: IP-адрес, время и адрес запроса. Они попадают в журналы сервера и нужны для защиты от подбора паролей и перегрузки.',
      ] },
      { title: 'Зачем и на каком основании', items: [
        'Исполнение договора: работа учебного кабинета, проведение уроков, проверка заданий, учёт абонементов.',
        'Законный интерес: безопасность аккаунтов и сервиса, предотвращение злоупотреблений.',
        'Юридическая обязанность: учёт оплат по законодательству о бухгалтерском учёте.',
        'Согласие: необязательные cookies. Сейчас они не используются; если появятся, мы спросим вас заранее.',
      ] },
      { title: 'Кто видит ваши данные', paragraphs: [
        'Задания, ответы, расписание и абонементы видят только ученик и его преподаватель. Мы не продаём и не передаём данные для рекламы.',
        'Для работы платформы мы пользуемся услугами обработчиков: MongoDB Atlas (база данных), Google (отправка писем через Gmail и шрифты Google Fonts) и хостинг-провайдер сервера. Они обрабатывают данные только по нашему поручению.',
        'Некоторые обработчики находятся за пределами Республики Молдова. Такая передача выполняется с гарантиями, предусмотренными Законом № 195/2024, например на основе стандартных договорных условий.',
      ] },
      { title: 'Сколько мы храним данные', items: [
        'Данные аккаунта и обучения — пока аккаунт активен.',
        'После удаления аккаунта данные удаляются или обезличиваются в течение 30 дней.',
        'Сведения об оплатах хранятся столько, сколько требует законодательство о бухгалтерском учёте.',
        'Журналы сервера — не дольше 90 дней.',
      ] },
      { title: 'Ваши права', paragraphs: [
        'Вы можете запросить доступ к своим данным, их исправление, удаление, ограничение обработки или выгрузку в машиночитаемом виде, возразить против обработки и в любой момент отозвать согласие. Напишите нам {contact}, мы ответим в течение одного месяца.',
        'Если вы считаете, что ваши права нарушены, вы можете подать жалобу в Национальный центр по защите персональных данных Республики Молдова (datepersonale.md).',
      ] },
      { title: 'Несовершеннолетние ученики', paragraphs: ['Если ученику нет 18 лет, аккаунт создаётся с согласия родителя или законного представителя. Родитель может воспользоваться всеми правами из этой политики от имени ребёнка.'] },
      { title: 'Безопасность', paragraphs: ['Пароли хранятся только в виде хешей, соединение защищено HTTPS, доступ к заданиям и файлам проверяется по роли и привязке ученика к преподавателю. Число попыток входа ограничено.'] },
      { title: 'Изменения политики', paragraphs: ['Мы обновляем политику при изменении сервиса или законодательства. Дата текущей редакции указана в начале страницы.'] },
    ],
  },
  cookies: {
    title: 'Политика cookies',
    intro: 'Какие cookies и похожие технологии использует {operator}, зачем они нужны и как ими управлять.',
    sections: [
      { title: 'Что такое cookies', paragraphs: ['Cookies, localStorage и sessionStorage — небольшие записи, которые сайт сохраняет в вашем браузере. Они позволяют оставаться в аккаунте и помнить ваши настройки между страницами.'] },
      { title: 'Что использует SpeakQuick', kind: 'storage', paragraphs: ['Мы используем только необходимое хранилище. Без него не работают вход в аккаунт и сохранение настроек, поэтому отдельное согласие для него не требуется.'] },
      { title: 'Аналитика и реклама', paragraphs: ['Аналитических, рекламных и отслеживающих cookies на сайте нет. Если мы решим их добавить, они будут включаться только после вашего согласия в настройках cookies.'] },
      { title: 'Сторонние ресурсы', paragraphs: ['Один из шрифтов сайта загружается с Google Fonts. При этом ваш браузер передаёт Google IP-адрес, но Google Fonts не сохраняет cookies на вашем устройстве.'] },
      { title: 'Как управлять cookies', paragraphs: [
        'Свой выбор можно изменить в любой момент кнопкой «Настройки cookies» внизу страницы. Сохранённые записи также можно удалить в настройках браузера.',
        'Если заблокировать необходимое хранилище, вход в аккаунт работать не будет.',
      ] },
      { title: 'Правовая основа', paragraphs: ['Политика составлена в соответствии с Законом Республики Молдова № 195/2024 о защите персональных данных. Подробнее об обработке данных — в политике конфиденциальности.'] },
    ],
  },
};

const en = {
  updated: 'Version of {date}',
  operatorLabels: { name: 'Controller', legalName: 'Legal entity', idno: 'IDNO', address: 'Address', city: 'City', email: 'Email', phone: 'Phone' },
  contactEmail: 'at {email}',
  contactFallback: 'through your SpeakQuick workspace or your teacher',
  storageColumns: { name: 'Name', place: 'Stored in', purpose: 'Purpose', duration: 'Duration' },
  storageRows: [
    ['sessionStorage', 'Keeps you signed in', 'Until you sign out or close the tab'],
    ['localStorage', 'Your cookie settings choice', '180 days'],
    ['localStorage', 'Selected interface language', 'Until you clear your browser data'],
    ['sessionStorage', 'Package chosen before registering', 'Until the order is placed or the tab is closed'],
  ],
  privacy: {
    title: 'Privacy policy',
    intro: 'How {operator} collects, uses and protects the personal data of students, parents and teachers. This policy follows Law No. 195/2024 of the Republic of Moldova on personal data protection.',
    sections: [
      { title: 'Who processes your data', kind: 'operator', paragraphs: ['The personal data controller is {operator}. For any question about your data, contact us {contact}.'] },
      { title: 'What data we receive', items: [
        'Account: name, email address, role (student or teacher) and a hash of your password. We never store the password itself.',
        'Learning: lesson schedule, homework, your answers, uploaded files (text, audio, video) and teacher feedback.',
        'Packages: chosen course, number of lessons, amount and payment status. The site never receives card details: payment happens outside the platform.',
        'Technical data: IP address, time and address of each request. They are written to server logs to protect against password guessing and overload.',
      ] },
      { title: 'Why and on what legal basis', items: [
        'Performance of a contract: running the workspace, lessons, homework review and package records.',
        'Legitimate interest: security of accounts and the service, preventing abuse.',
        'Legal obligation: payment records required by accounting law.',
        'Consent: optional cookies. None are used today; if that changes, we will ask you first.',
      ] },
      { title: 'Who sees your data', paragraphs: [
        'Homework, answers, schedules and packages are visible only to the student and their teacher. We do not sell data or share it for advertising.',
        'To run the platform we use processors: MongoDB Atlas (database), Google (email via Gmail and Google Fonts) and the server hosting provider. They process data only on our instructions.',
        'Some processors are located outside the Republic of Moldova. Such transfers use the safeguards provided by Law No. 195/2024, for example standard contractual clauses.',
      ] },
      { title: 'How long we keep data', items: [
        'Account and learning data: while the account is active.',
        'After an account is deleted, its data is deleted or anonymised within 30 days.',
        'Payment records: as long as accounting law requires.',
        'Server logs: no longer than 90 days.',
      ] },
      { title: 'Your rights', paragraphs: [
        'You can ask to access, correct, delete or export your data, restrict or object to processing, and withdraw consent at any time. Contact us {contact} and we will reply within one month.',
        'If you believe your rights have been violated, you can file a complaint with the National Center for Personal Data Protection of the Republic of Moldova (datepersonale.md).',
      ] },
      { title: 'Students under 18', paragraphs: ['If a student is under 18, the account is created with the consent of a parent or legal guardian. The parent may exercise every right in this policy on the child’s behalf.'] },
      { title: 'Security', paragraphs: ['Passwords are stored only as hashes, connections use HTTPS, and access to homework and files is checked by role and by the student–teacher link. Sign-in attempts are rate limited.'] },
      { title: 'Changes to this policy', paragraphs: ['We update this policy when the service or the law changes. The current version date is shown at the top of the page.'] },
    ],
  },
  cookies: {
    title: 'Cookie policy',
    intro: 'Which cookies and similar technologies {operator} uses, why they are needed and how to manage them.',
    sections: [
      { title: 'What cookies are', paragraphs: ['Cookies, localStorage and sessionStorage are small records a site saves in your browser. They keep you signed in and remember your settings between pages.'] },
      { title: 'What SpeakQuick uses', kind: 'storage', paragraphs: ['We use essential storage only. Sign-in and saved settings do not work without it, so it does not require separate consent.'] },
      { title: 'Analytics and advertising', paragraphs: ['The site has no analytics, advertising or tracking cookies. If we ever add them, they will only switch on after you consent in the cookie settings.'] },
      { title: 'Third-party resources', paragraphs: ['One of the site’s fonts is loaded from Google Fonts. Your browser sends your IP address to Google, but Google Fonts does not store cookies on your device.'] },
      { title: 'Managing cookies', paragraphs: [
        'You can change your choice at any time with the “Cookie settings” button at the bottom of the page. Saved records can also be deleted in your browser settings.',
        'If you block essential storage, signing in will not work.',
      ] },
      { title: 'Legal basis', paragraphs: ['This policy follows Law No. 195/2024 of the Republic of Moldova on personal data protection. See the privacy policy for more about how we process data.'] },
    ],
  },
};

const de = {
  updated: 'Fassung vom {date}',
  operatorLabels: { name: 'Verantwortlicher', legalName: 'Juristische Person', idno: 'IDNO', address: 'Adresse', city: 'Stadt', email: 'E-Mail', phone: 'Telefon' },
  contactEmail: 'unter {email}',
  contactFallback: 'über Ihren SpeakQuick-Bereich oder Ihre Lehrkraft',
  storageColumns: { name: 'Name', place: 'Speicherort', purpose: 'Zweck', duration: 'Dauer' },
  storageRows: [
    ['sessionStorage', 'Hält Sie angemeldet', 'Bis zur Abmeldung oder bis der Tab geschlossen wird'],
    ['localStorage', 'Ihre Auswahl in den Cookie-Einstellungen', '180 Tage'],
    ['localStorage', 'Gewählte Sprache der Oberfläche', 'Bis Sie die Browserdaten löschen'],
    ['sessionStorage', 'Vor der Registrierung gewähltes Paket', 'Bis zur Bestellung oder bis der Tab geschlossen wird'],
  ],
  privacy: {
    title: 'Datenschutzerklärung',
    intro: 'Wie {operator} personenbezogene Daten von Lernenden, Eltern und Lehrkräften erhebt, nutzt und schützt. Diese Erklärung folgt dem Gesetz Nr. 195/2024 der Republik Moldau über den Schutz personenbezogener Daten.',
    sections: [
      { title: 'Wer Ihre Daten verarbeitet', kind: 'operator', paragraphs: ['Verantwortlicher für die Verarbeitung ist {operator}. Bei Fragen zu Ihren Daten erreichen Sie uns {contact}.'] },
      { title: 'Welche Daten wir erhalten', items: [
        'Konto: Name, E-Mail-Adresse, Rolle (Lernende oder Lehrkraft) und ein Hash Ihres Passworts. Das Passwort selbst speichern wir nicht.',
        'Lernen: Unterrichtsplan, Hausaufgaben, Ihre Antworten, hochgeladene Dateien (Text, Audio, Video) und Feedback der Lehrkraft.',
        'Pakete: gewählter Kurs, Anzahl der Stunden, Betrag und Zahlungsstatus. Kartendaten erhält die Website nicht: Die Zahlung erfolgt außerhalb der Plattform.',
        'Technische Daten: IP-Adresse, Zeit und Adresse jeder Anfrage. Sie landen in den Serverprotokollen und schützen vor Passwortraten und Überlastung.',
      ] },
      { title: 'Zwecke und Rechtsgrundlagen', items: [
        'Vertragserfüllung: Lernbereich, Unterricht, Korrektur der Hausaufgaben und Paketverwaltung.',
        'Berechtigtes Interesse: Sicherheit der Konten und des Dienstes, Schutz vor Missbrauch.',
        'Rechtliche Pflicht: Zahlungsnachweise nach dem Buchhaltungsrecht.',
        'Einwilligung: optionale Cookies. Derzeit werden keine genutzt; ändert sich das, fragen wir Sie vorher.',
      ] },
      { title: 'Wer Ihre Daten sieht', paragraphs: [
        'Hausaufgaben, Antworten, Stundenplan und Pakete sehen nur die Lernenden und ihre Lehrkraft. Wir verkaufen keine Daten und geben sie nicht für Werbung weiter.',
        'Für den Betrieb nutzen wir Auftragsverarbeiter: MongoDB Atlas (Datenbank), Google (E-Mail über Gmail und Google Fonts) und den Hosting-Anbieter des Servers. Sie verarbeiten Daten nur nach unseren Weisungen.',
        'Einige Auftragsverarbeiter sitzen außerhalb der Republik Moldau. Solche Übermittlungen erfolgen mit den Garantien des Gesetzes Nr. 195/2024, etwa auf Grundlage von Standardvertragsklauseln.',
      ] },
      { title: 'Wie lange wir Daten speichern', items: [
        'Konto- und Lerndaten: solange das Konto aktiv ist.',
        'Nach Löschung des Kontos werden die Daten innerhalb von 30 Tagen gelöscht oder anonymisiert.',
        'Zahlungsnachweise: so lange, wie das Buchhaltungsrecht es verlangt.',
        'Serverprotokolle: höchstens 90 Tage.',
      ] },
      { title: 'Ihre Rechte', paragraphs: [
        'Sie können Auskunft, Berichtigung, Löschung oder Herausgabe Ihrer Daten verlangen, die Verarbeitung einschränken lassen oder ihr widersprechen und eine Einwilligung jederzeit widerrufen. Schreiben Sie uns {contact}, wir antworten innerhalb eines Monats.',
        'Wenn Sie Ihre Rechte verletzt sehen, können Sie sich beim Nationalen Zentrum für den Schutz personenbezogener Daten der Republik Moldau beschweren (datepersonale.md).',
      ] },
      { title: 'Lernende unter 18 Jahren', paragraphs: ['Ist ein Lernender jünger als 18, wird das Konto mit Zustimmung eines Elternteils oder gesetzlichen Vertreters angelegt. Die Eltern können alle Rechte aus dieser Erklärung für das Kind ausüben.'] },
      { title: 'Sicherheit', paragraphs: ['Passwörter werden nur als Hash gespeichert, Verbindungen sind per HTTPS geschützt, und der Zugriff auf Aufgaben und Dateien wird anhand der Rolle und der Zuordnung zur Lehrkraft geprüft. Anmeldeversuche sind begrenzt.'] },
      { title: 'Änderungen', paragraphs: ['Wir aktualisieren diese Erklärung, wenn sich der Dienst oder die Rechtslage ändert. Das Datum der aktuellen Fassung steht oben auf der Seite.'] },
    ],
  },
  cookies: {
    title: 'Cookie-Richtlinie',
    intro: 'Welche Cookies und ähnlichen Technologien {operator} nutzt, wozu sie dienen und wie Sie sie verwalten.',
    sections: [
      { title: 'Was Cookies sind', paragraphs: ['Cookies, localStorage und sessionStorage sind kleine Einträge, die eine Website in Ihrem Browser speichert. Sie halten Sie angemeldet und merken sich Ihre Einstellungen zwischen den Seiten.'] },
      { title: 'Was SpeakQuick nutzt', kind: 'storage', paragraphs: ['Wir nutzen ausschließlich notwendigen Speicher. Ohne ihn funktionieren Anmeldung und gespeicherte Einstellungen nicht, daher ist keine gesonderte Einwilligung nötig.'] },
      { title: 'Analyse und Werbung', paragraphs: ['Die Website setzt keine Analyse-, Werbe- oder Tracking-Cookies ein. Sollten wir sie einführen, werden sie erst nach Ihrer Einwilligung in den Cookie-Einstellungen aktiv.'] },
      { title: 'Dienste Dritter', paragraphs: ['Eine der Schriften wird von Google Fonts geladen. Dabei übermittelt Ihr Browser Ihre IP-Adresse an Google; Google Fonts speichert jedoch keine Cookies auf Ihrem Gerät.'] },
      { title: 'Cookies verwalten', paragraphs: [
        'Ihre Auswahl ändern Sie jederzeit über die Schaltfläche „Cookie-Einstellungen“ unten auf der Seite. Gespeicherte Einträge lassen sich auch in den Browsereinstellungen löschen.',
        'Wenn Sie notwendigen Speicher blockieren, funktioniert die Anmeldung nicht.',
      ] },
      { title: 'Rechtsgrundlage', paragraphs: ['Diese Richtlinie folgt dem Gesetz Nr. 195/2024 der Republik Moldau über den Schutz personenbezogener Daten. Mehr zur Datenverarbeitung lesen Sie in der Datenschutzerklärung.'] },
    ],
  },
};

const es = {
  updated: 'Versión del {date}',
  operatorLabels: { name: 'Responsable', legalName: 'Persona jurídica', idno: 'IDNO', address: 'Dirección', city: 'Ciudad', email: 'Correo', phone: 'Teléfono' },
  contactEmail: 'en {email}',
  contactFallback: 'desde tu espacio de SpeakQuick o a través de tu profesor',
  storageColumns: { name: 'Nombre', place: 'Dónde se guarda', purpose: 'Para qué', duration: 'Duración' },
  storageRows: [
    ['sessionStorage', 'Mantiene tu sesión iniciada', 'Hasta cerrar sesión o cerrar la pestaña'],
    ['localStorage', 'Tu elección en la configuración de cookies', '180 días'],
    ['localStorage', 'Idioma elegido de la interfaz', 'Hasta que borres los datos del navegador'],
    ['sessionStorage', 'Bono elegido antes de registrarte', 'Hasta hacer el pedido o cerrar la pestaña'],
  ],
  privacy: {
    title: 'Política de privacidad',
    intro: 'Cómo {operator} recoge, usa y protege los datos personales de alumnos, padres y profesores. Esta política sigue la Ley n.º 195/2024 de la República de Moldavia sobre la protección de datos personales.',
    sections: [
      { title: 'Quién trata tus datos', kind: 'operator', paragraphs: ['El responsable del tratamiento es {operator}. Para cualquier pregunta sobre tus datos, contáctanos {contact}.'] },
      { title: 'Qué datos recibimos', items: [
        'Cuenta: nombre, correo electrónico, rol (alumno o profesor) y un hash de tu contraseña. Nunca guardamos la contraseña en sí.',
        'Aprendizaje: calendario de clases, tareas, tus respuestas, archivos subidos (texto, audio, vídeo) y comentarios del profesor.',
        'Bonos: curso elegido, número de clases, importe y estado del pago. El sitio no recibe datos de tarjetas: el pago se hace fuera de la plataforma.',
        'Datos técnicos: dirección IP, hora y dirección de cada solicitud. Se guardan en los registros del servidor para proteger contra intentos de adivinar contraseñas y sobrecargas.',
      ] },
      { title: 'Para qué y con qué base legal', items: [
        'Ejecución del contrato: el espacio de estudio, las clases, la revisión de tareas y el registro de bonos.',
        'Interés legítimo: seguridad de las cuentas y del servicio, prevención de abusos.',
        'Obligación legal: registros de pagos exigidos por la ley de contabilidad.',
        'Consentimiento: cookies opcionales. Hoy no se usa ninguna; si eso cambia, te lo preguntaremos antes.',
      ] },
      { title: 'Quién ve tus datos', paragraphs: [
        'Las tareas, respuestas, calendario y bonos solo los ven el alumno y su profesor. No vendemos datos ni los compartimos con fines publicitarios.',
        'Para funcionar usamos encargados del tratamiento: MongoDB Atlas (base de datos), Google (correo mediante Gmail y Google Fonts) y el proveedor de alojamiento del servidor. Solo tratan datos siguiendo nuestras instrucciones.',
        'Algunos encargados están fuera de la República de Moldavia. Estas transferencias se hacen con las garantías previstas en la Ley n.º 195/2024, por ejemplo cláusulas contractuales tipo.',
      ] },
      { title: 'Cuánto tiempo guardamos los datos', items: [
        'Datos de cuenta y aprendizaje: mientras la cuenta esté activa.',
        'Tras eliminar la cuenta, sus datos se borran o se anonimizan en un plazo de 30 días.',
        'Registros de pagos: el tiempo que exija la ley de contabilidad.',
        'Registros del servidor: no más de 90 días.',
      ] },
      { title: 'Tus derechos', paragraphs: [
        'Puedes pedir acceso, rectificación, supresión o portabilidad de tus datos, limitar el tratamiento u oponerte a él y retirar tu consentimiento en cualquier momento. Escríbenos {contact} y responderemos en un mes.',
        'Si crees que se han vulnerado tus derechos, puedes presentar una reclamación ante el Centro Nacional de Protección de Datos Personales de la República de Moldavia (datepersonale.md).',
      ] },
      { title: 'Alumnos menores de 18 años', paragraphs: ['Si el alumno tiene menos de 18 años, la cuenta se crea con el consentimiento de su madre, padre o representante legal, que puede ejercer en su nombre todos los derechos de esta política.'] },
      { title: 'Seguridad', paragraphs: ['Las contraseñas se guardan solo como hash, las conexiones usan HTTPS y el acceso a tareas y archivos se comprueba según el rol y el vínculo entre alumno y profesor. Los intentos de inicio de sesión están limitados.'] },
      { title: 'Cambios en esta política', paragraphs: ['Actualizamos esta política cuando cambian el servicio o la ley. La fecha de la versión actual aparece al principio de la página.'] },
    ],
  },
  cookies: {
    title: 'Política de cookies',
    intro: 'Qué cookies y tecnologías similares usa {operator}, para qué sirven y cómo gestionarlas.',
    sections: [
      { title: 'Qué son las cookies', paragraphs: ['Las cookies, localStorage y sessionStorage son pequeños registros que un sitio guarda en tu navegador. Mantienen tu sesión iniciada y recuerdan tus ajustes entre páginas.'] },
      { title: 'Qué usa SpeakQuick', kind: 'storage', paragraphs: ['Solo usamos almacenamiento necesario. Sin él no funcionan el inicio de sesión ni los ajustes guardados, por eso no requiere un consentimiento aparte.'] },
      { title: 'Analítica y publicidad', paragraphs: ['El sitio no tiene cookies de analítica, publicidad ni seguimiento. Si algún día las añadimos, solo se activarán después de tu consentimiento en la configuración de cookies.'] },
      { title: 'Recursos de terceros', paragraphs: ['Una de las fuentes del sitio se carga desde Google Fonts. Tu navegador envía tu dirección IP a Google, pero Google Fonts no guarda cookies en tu dispositivo.'] },
      { title: 'Cómo gestionar las cookies', paragraphs: [
        'Puedes cambiar tu elección en cualquier momento con el botón «Configuración de cookies» al pie de la página. También puedes borrar los registros guardados en los ajustes del navegador.',
        'Si bloqueas el almacenamiento necesario, el inicio de sesión no funcionará.',
      ] },
      { title: 'Base legal', paragraphs: ['Esta política sigue la Ley n.º 195/2024 de la República de Moldavia sobre la protección de datos personales. Consulta la política de privacidad para saber más sobre el tratamiento de datos.'] },
    ],
  },
};

export { STORAGE_NAMES };
export const legalTexts = { ru, en, de, es };
