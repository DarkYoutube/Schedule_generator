/* store.js — состояние приложения и проверка загруженных данных.
   Здесь нет работы с DOM: файл можно запускать и тестировать отдельно. */
window.App = window.App || {};

App.store = {
  data: null,        // проверенные входные данные (формат input.json)
  lessons: [],       // расписание: [{id, group, subject, teacher_id, teacher, day, pair, classroom}]
  penalty: 0,        // текущий штраф расписания
  conflicts: [],     // текущие конфликты (см. validator.js)
  subjectColor: {},  // дисциплина -> номер цвета 0..5
  viewBy: 'g',       // режим просмотра: g — группа, t — преподаватель, r — аудитория
  viewVal: null,     // выбранное значение фильтра
  dragId: null,      // id пары, которую сейчас тащат

  /** Проверяет структуру JSON и запоминает данные. При ошибке бросает Error с понятным текстом. */
  setData(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Файл должен содержать JSON-объект');
    const d = JSON.parse(JSON.stringify(raw)); // работаем с копией

    const st = d.settings;
    if (!st || !Array.isArray(st.days) || !st.days.length) throw new Error('В settings нет списка days');
    if (!(st.pairs_per_day >= 1)) throw new Error('В settings.pairs_per_day должно быть число ≥ 1');
    st.breaks_minutes = st.breaks_minutes || {};

    for (const k of ['groups', 'teachers', 'classrooms', 'lessons']) {
      if (!Array.isArray(d[k]) || !d[k].length) throw new Error('В JSON нет непустого списка «' + k + '»');
    }
    d.groups = d.groups.map(g => (typeof g === 'string' ? g : g.name)); // допускаем и объекты
    d.transition_rules = d.transition_rules || [];

    const teacherIds = new Set(d.teachers.map(t => t.id));
    const roomIds = new Set(d.classrooms.map(r => r.id));
    d.lessons.forEach((l, i) => {
      if (!d.groups.includes(l.group)) throw new Error(`lessons[${i}]: группы «${l.group}» нет в списке groups`);
      if (!teacherIds.has(l.teacher_id)) throw new Error(`lessons[${i}]: преподавателя «${l.teacher_id}» нет в teachers`);
    });
    d.transition_rules.forEach((r, i) => {
      if (!roomIds.has(r.from) || !roomIds.has(r.to)) throw new Error(`transition_rules[${i}]: неизвестная аудитория`);
      if (!(+r.minutes > 0)) throw new Error(`transition_rules[${i}]: время должно быть положительным числом`);
    });

    // каждой дисциплине — свой цвет (по кругу, 6 цветов в CSS)
    this.subjectColor = {};
    [...new Set(d.lessons.map(l => l.subject))].forEach((s, i) => { this.subjectColor[s] = i % 6; });

    this.data = d;
    this.lessons = [];
    this.conflicts = [];
    this.penalty = 0;
  },

  /** Имя преподавателя по id. */
  teacherName(id) {
    const t = this.data.teachers.find(x => x.id === id);
    return t ? t.name : id;
  }
};
