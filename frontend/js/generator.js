/* generator.js — демо-генератор в браузере (порт generate_schedule из scheduler.py).
   Нужен, чтобы страницу можно было показать без запущенного сервера.
   Боевой режим — серверный (см. api.js). */
window.App = window.App || {};

App.generator = {
  pick: arr => arr[Math.floor(Math.random() * arr.length)],

  /** Эволюция: случайное расписание -> мутации -> оставляем лучшее.
      onProgress({gen, total, penalty, lessons}) вызывается во время работы. */
  run(data, generations, onProgress) {
    const { MUTANTS } = App.config, check = App.validator.check;
    const days = data.settings.days;
    const pairs = Array.from({ length: data.settings.pairs_per_day }, (_, i) => i + 1);
    const rooms = data.classrooms.map(r => r.id);

    // стартовая «особь»: каждой паре из нагрузки — случайные день, пара и аудитория
    let best = data.lessons.map((it, i) => ({
      id: i, group: it.group, subject: it.subject,
      teacher_id: it.teacher_id, teacher: App.store.teacherName(it.teacher_id),
      day: this.pick(days), pair: this.pick(pairs), classroom: this.pick(rooms)
    }));
    let bestRes = check(best, data);

    return new Promise(resolve => {
      let gen = 0;
      const tick = () => {
        // по 5 поколений за тик, чтобы страница не зависала
        for (let k = 0; k < 5 && gen < generations && bestRes.penalty > 0; k++, gen++) {
          for (let m = 0; m < MUTANTS; m++) {
            const cand = best.map(x => ({ ...x }));
            const c = cand[Math.floor(Math.random() * cand.length)];
            c.day = this.pick(days); c.pair = this.pick(pairs); c.classroom = this.pick(rooms);
            const res = check(cand, data);
            if (res.penalty < bestRes.penalty) { best = cand; bestRes = res; }
          }
        }
        onProgress({ gen, total: generations, penalty: bestRes.penalty, lessons: best });
        if (gen < generations && bestRes.penalty > 0) setTimeout(tick, 0);
        else resolve({ penalty: bestRes.penalty, conflicts: bestRes.conflicts.map(c => c.tx), schedule: best });
      };
      tick();
    });
  }
};
