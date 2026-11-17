// Сетки часов из слов на языках сайта. Слово → [строка, первая буква, длина].
// phrase(hours, step) возвращает слова для времени с шагом 5 минут (hours — 0…23, step — 0, 5 … 55).
const hour12 = (hours, offset = 0) => (hours + offset) % 12;

const en = {
  grid: [
    'ITLISASTIME',
    'ACQUARTERDC',
    'TWENTYFIVEX',
    'HALFSTENFTO',
    'PASTERUNINE',
    'ONESIXTHREE',
    'FOURFIVETWO',
    'EIGHTELEVEN',
    'SEVENTWELVE',
    'TENSEOCLOCK',
  ],
  words: {
    it: [0, 0, 2], is: [0, 3, 2], a: [1, 0, 1], quarter: [1, 2, 7], twenty: [2, 0, 6], five: [2, 6, 4],
    half: [3, 0, 4], ten: [3, 5, 3], to: [3, 9, 2], past: [4, 0, 4], oclock: [9, 5, 6],
    h0: [8, 5, 6], h1: [5, 0, 3], h2: [6, 8, 3], h3: [5, 6, 5], h4: [6, 0, 4], h5: [6, 4, 4],
    h6: [5, 3, 3], h7: [8, 0, 5], h8: [7, 0, 5], h9: [4, 7, 4], h10: [9, 0, 3], h11: [7, 5, 6],
  },
  phrase(hours, step) {
    const minutes = {
      0: [], 5: ['five', 'past'], 10: ['ten', 'past'], 15: ['a', 'quarter', 'past'], 20: ['twenty', 'past'],
      25: ['twenty', 'five', 'past'], 30: ['half', 'past'], 35: ['twenty', 'five', 'to'], 40: ['twenty', 'to'],
      45: ['a', 'quarter', 'to'], 50: ['ten', 'to'], 55: ['five', 'to'],
    }[step];
    // После половины часа — «TWENTY TO ELEVEN».
    const hour = `h${hour12(hours, step > 30 ? 1 : 0)}`;
    // Ровно час: «IT IS TEN OCLOCK».
    return step === 0 ? ['it', 'is', hour, 'oclock'] : ['it', 'is', ...minutes, hour];
  },
};

const de = {
  grid: [
    'ESKISTAFÜNF',
    'ZEHNZWANZIG',
    'DREIVIERTEL',
    'VORFUNKNACH',
    'HALBAELFÜNF',
    'EINSXAMZWEI',
    'DREIPMJVIER',
    'SECHSNLACHT',
    'SIEBENZWÖLF',
    'ZEHNEUNKUHR',
  ],
  words: {
    es: [0, 0, 2], ist: [0, 3, 3], fuenf: [0, 7, 4], zehn: [1, 0, 4], zwanzig: [1, 4, 7], viertel: [2, 4, 7],
    vor: [3, 0, 3], nach: [3, 7, 4], halb: [4, 0, 4], uhr: [9, 8, 3], ein: [5, 0, 3],
    h0: [8, 6, 5], h1: [5, 0, 4], h2: [5, 7, 4], h3: [6, 0, 4], h4: [6, 7, 4], h5: [4, 7, 4],
    h6: [7, 0, 5], h7: [8, 0, 6], h8: [7, 7, 4], h9: [9, 3, 4], h10: [9, 0, 4], h11: [4, 5, 3],
  },
  phrase(hours, step) {
    const minutes = {
      0: [], 5: ['fuenf', 'nach'], 10: ['zehn', 'nach'], 15: ['viertel', 'nach'], 20: ['zwanzig', 'nach'],
      25: ['fuenf', 'vor', 'halb'], 30: ['halb'], 35: ['fuenf', 'nach', 'halb'], 40: ['zwanzig', 'vor'],
      45: ['viertel', 'vor'], 50: ['zehn', 'vor'], 55: ['fuenf', 'vor'],
    }[step];
    // С 25 минут время считается к следующему часу: «fünf vor halb vier».
    const hour = hour12(hours, step >= 25 ? 1 : 0);
    // Ровно час: «ES IST EIN UHR», в остальное время — «EINS».
    if (step === 0) return ['es', 'ist', hour === 1 ? 'ein' : `h${hour}`, 'uhr'];
    return ['es', 'ist', ...minutes, `h${hour}`];
  },
};

const es = {
  grid: [
    'ESONELASUNA',
    'DOSITRESORE',
    'CUATROCINCO',
    'SEISASIETEN',
    'OCHONUEVEYO',
    'LADIEZSONCE',
    'DOCELYMENOS',
    'OVEINTEDIEZ',
    'VEINTICINCO',
    'MEDIACUARTO',
  ],
  words: {
    es: [0, 0, 2], son: [0, 1, 3], la: [0, 5, 2], las: [0, 5, 3], y: [6, 5, 1], menos: [6, 6, 5],
    veinte: [7, 1, 6], diez: [7, 7, 4], veinticinco: [8, 0, 11], cinco: [8, 6, 5], media: [9, 0, 5], cuarto: [9, 5, 6],
    h0: [6, 0, 4], h1: [0, 8, 3], h2: [1, 0, 3], h3: [1, 4, 4], h4: [2, 0, 6], h5: [2, 6, 5],
    h6: [3, 0, 4], h7: [3, 5, 5], h8: [4, 0, 4], h9: [4, 4, 5], h10: [5, 2, 4], h11: [5, 7, 4],
  },
  phrase(hours, step) {
    const minutes = {
      0: [], 5: ['y', 'cinco'], 10: ['y', 'diez'], 15: ['y', 'cuarto'], 20: ['y', 'veinte'], 25: ['y', 'veinticinco'],
      30: ['y', 'media'], 35: ['menos', 'veinticinco'], 40: ['menos', 'veinte'], 45: ['menos', 'cuarto'],
      50: ['menos', 'diez'], 55: ['menos', 'cinco'],
    }[step];
    const hour = hour12(hours, step > 30 ? 1 : 0);
    // «ES LA UNA», но «SON LAS DOS».
    return [...(hour === 1 ? ['es', 'la'] : ['son', 'las']), `h${hour}`, ...minutes];
  },
};

const ru = {
  grid: [
    'ОДИННАДЦАТЬДВАЮ',
    'ДВЕНАДЦАТЬТРИЖЭ',
    'ЧЕТЫРЕПЯТЬСЕМЬЫ',
    'ШЕСТЬВОСЕМЬЮЛКЭ',
    'ДЕВЯТЬДЕСЯТЬЗИМ',
    'ЧАСАЧАСОВСОРОКЮ',
    'ДВАДЦАТЬДЕСЯТЬЖ',
    'ТРИДЦАТЬРОВНОЭЯ',
    'ПЯТЬДЕСЯТПЯТЬЛЫ',
    'ПЯТНАДЦАТЬМИНУТ',
  ],
  words: {
    chas: [5, 0, 3], chasa: [5, 0, 4], chasov: [5, 4, 5], rovno: [7, 8, 5], minut: [9, 10, 5],
    m5: [8, 9, 4], m10: [6, 8, 6], m15: [9, 0, 10], m20: [6, 0, 8], m30: [7, 0, 8], m40: [5, 9, 5], m50: [8, 0, 9],
    h0: [1, 0, 10], h2: [0, 11, 3], h3: [1, 10, 3], h4: [2, 0, 6], h5: [2, 6, 4], h6: [3, 0, 5],
    h7: [2, 10, 4], h8: [3, 5, 6], h9: [4, 0, 6], h10: [4, 6, 6], h11: [0, 0, 11],
  },
  phrase(hours, step) {
    const hour = hour12(hours);
    // «ЧАС», «ДВА/ТРИ/ЧЕТЫРЕ ЧАСА», «ПЯТЬ…ДВЕНАДЦАТЬ ЧАСОВ».
    const hourWords = hour === 1 ? ['chas'] : [`h${hour}`, [2, 3, 4].includes(hour) ? 'chasa' : 'chasov'];
    const minutes = {
      0: ['rovno'], 5: ['m5'], 10: ['m10'], 15: ['m15'], 20: ['m20'], 25: ['m20', 'm5'], 30: ['m30'],
      35: ['m30', 'm5'], 40: ['m40'], 45: ['m40', 'm5'], 50: ['m50'], 55: ['m50', 'm5'],
    }[step];
    return [...hourWords, ...minutes, ...(step ? ['minut'] : [])];
  },
};

export const WORD_CLOCKS = { en, de, es, ru };
