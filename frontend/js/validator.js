/* validator.js — проверка расписания на конфликты (UC3).
   Это порт функции calculate_penalty из scheduler.py: те же правила и те же веса штрафов.
   Нужен, чтобы после ручной правки (перетаскивания) сразу пересчитать конфликты,
   не обращаясь к серверу. Если меняете правила в scheduler.py — меняйте и здесь. */
window.App = window.App || {};

App.validator = {
  /** Возвращает {penalty, conflicts}. Конфликт: {kind: 'hard'|'move'|'window', h, tx, ids}. */
  check(L, data) {
    data = data || App.store.data;
    const P = App.config.PENALTY, out = [];
    let penalty = 0;
    const add = (kind, tx, ids) => {
      penalty += P[kind];
      out.push({ kind, h: kind !== 'window', tx, ids });
    };

    // справочники для быстрого поиска (как словари в Python)
    const rules = new Map(data.transition_rules.map(r => [r.from + '→' + r.to, +r.minutes]));
    const names = new Map(data.teachers.map(t => [t.id, t.name]));
    const unavailable = new Map(data.teachers.map(t =>
      [t.id, new Set((t.unavailable || []).map(u => u.day + '|' + u.pair))]));

    // занятые «преподаватель/группа/аудитория в слоте»: ключ -> id пар, которые там стоят
    const busyT = new Map(), busyG = new Map(), busyR = new Map();
    const touch = (map, key, id, text) => {
      let ids = map.get(key);
      if (ids) add('hard', text, [...ids, id]); else { ids = []; map.set(key, ids); }
      ids.push(id);
    };

    // жёсткие ограничения
    for (const l of L) {
      const slot = l.day + '|' + l.pair;
      const when = `${l.day}, ${l.pair} пара`;
      const tn = names.get(l.teacher_id) || l.teacher_id;
      if ((unavailable.get(l.teacher_id) || new Set()).has(slot)) {
        add('hard', `${tn} не может вести пару: ${when}`, [l.id]);
      }
      touch(busyT, slot + '|' + l.teacher_id, l.id, `Накладка преподавателя ${tn}: ${when}`);
      touch(busyG, slot + '|' + l.group, l.id, `Накладка у группы ${l.group}: ${when}`);
      touch(busyR, slot + '|' + l.classroom, l.id, `Аудитория ${l.classroom} занята дважды: ${when}`);
    }

    // время перехода между подряд идущими парами и «окна» — по каждой группе и дню
    const breaks = data.settings.breaks_minutes;
    for (const group of data.groups) {
      for (const day of data.settings.days) {
        const dayLessons = L.filter(l => l.group === group && l.day === day).sort((a, b) => a.pair - b.pair);
        for (let i = 0; i < dayLessons.length - 1; i++) {
          const a = dayLessons[i], b = dayLessons[i + 1];
          const gap = b.pair - a.pair;
          if (gap === 1) {
            const need = rules.get(a.classroom + '→' + b.classroom) || 0;
            const have = breaks[a.pair + '-' + b.pair] ?? App.config.DEFAULT_BREAK;
            if (need > have) {
              add('move', `Группа ${group} (${day}): не успевает перейти ${a.classroom} → ${b.classroom} ` +
                          `(нужно ${need} мин, перемена ${have} мин)`, [a.id, b.id]);
            }
          } else if (gap > 1) {
            add('window', `«Окно» у группы ${group} (${day}): между ${a.pair} и ${b.pair} парой`, [a.id, b.id]);
          }
        }
      }
    }
    return { penalty, conflicts: out };
  }
};
