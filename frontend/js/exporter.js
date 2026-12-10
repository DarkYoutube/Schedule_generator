/* exporter.js — выгрузка: шаблон данных, расписание в JSON, файл .ics для календаря (UC5). */
window.App = window.App || {};

App.exporter = {
  download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  },

  template() {
    this.download('input.json', JSON.stringify(App.sampleData, null, 2), 'application/json');
  },

  /** Расписание в том же виде, в каком его отдаёт сервер. */
  schedule() {
    const { store } = App;
    const body = { penalty: store.penalty, conflicts: store.conflicts.map(c => c.tx), schedule: store.lessons };
    this.download('расписание.json', JSON.stringify(body, null, 2), 'application/json');
  },

  /** .ics для группы: ближайшая неделя, повтор 16 недель, напоминание за 15 минут. */
  ics(group) {
    const { store, config } = App;
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7)); // ближайший понедельник
    const p = n => String(n).padStart(2, '0');
    const stamp = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    const clock = s => s.replace(':', '') + '00';

    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Raspisanie//RU', 'CALSCALE:GREGORIAN'];
    store.lessons.filter(l => l.group === group).forEach(l => {
      const time = config.PAIR_TIMES[l.pair - 1];
      const dayIdx = config.WEEKDAYS.indexOf(l.day);
      if (!time || dayIdx < 0) return; // для нестандартной пары/дня время неизвестно
      const day = new Date(monday);
      day.setDate(monday.getDate() + dayIdx);
      const [from, to] = time.split('–');
      out.push('BEGIN:VEVENT',
        `UID:pair-${l.id}-${group}@raspisanie`,
        `DTSTAMP:${stamp(now)}T000000Z`,
        `DTSTART:${stamp(day)}T${clock(from)}`,
        `DTEND:${stamp(day)}T${clock(to)}`,
        'RRULE:FREQ=WEEKLY;COUNT=16',
        `SUMMARY:${l.subject}`,
        `LOCATION:${l.classroom}`,
        `DESCRIPTION:${l.teacher}`,
        'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Пара', 'END:VALARM',
        'END:VEVENT');
    });
    out.push('END:VCALENDAR');
    this.download(`расписание-${group}.ics`, out.join('\r\n'), 'text/calendar');
  }
};
