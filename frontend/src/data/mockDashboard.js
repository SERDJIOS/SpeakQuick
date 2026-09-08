export const studentDashboard = {
  name: 'Serhii Hrytsenko',
  level: 'A2+',
  targetLevel: 'B1',
  lessonsRemaining: 8,
  lessonsTotal: 12,
  nextLesson: 'Thursday, 18:30',
  streak: 6,
  homework: [
    { task: 'Write a travel story', due: 'Today', status: 'Waiting', feedback: 'Teacher review after upload' },
    { task: 'Conditionals drill', due: 'Tomorrow', status: 'Open', feedback: '15 short answers' },
    { task: 'Speaking recap', due: 'Friday', status: 'Draft', feedback: 'Record 2 minutes' },
  ],
  recordings: [
    { title: 'Conversation Week 04', length: '42 min', focus: 'Travel phrases' },
    { title: 'Grammar Clinic', length: '28 min', focus: 'First conditional' },
  ],
};

export const teacherDashboard = {
  teacher: 'Teacher Console',
  students: [
    { name: 'Serhii Hrytsenko', level: 'A2+', nextLesson: 'Thu 18:30', homework: 'Waiting review', recordings: 2 },
    { name: 'Anna Keller', level: 'B1', nextLesson: 'Fri 10:00', homework: 'Submitted', recordings: 5 },
    { name: 'Maksym Novak', level: 'A1', nextLesson: 'Mon 17:15', homework: 'Open', recordings: 1 },
    { name: 'Lina Weber', level: 'B2', nextLesson: 'Wed 19:00', homework: 'Needs comment', recordings: 8 },
  ],
  queue: [
    'Check Serhii travel story',
    'Upload B1 speaking recording',
    'Send Lina vocabulary pack',
  ],
};
