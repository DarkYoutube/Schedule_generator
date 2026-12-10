/* ui.js — отрисовка. Берёт состояние из App.store и рисует; логики расписания здесь нет. */
window.App = window.App || {};

App.ui = {
  $: s => document.querySelector(s),
  esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),

  toast(text) {
    const el = this.$('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._t);
    this._t = setTimeout(() => el.classList.remove('show'), 3200);
  },

  /** Чипы со сводкой данных, правила перехода и перемены. */
  renderData() {
    const d = App.store.data, e = this.esc;
    const items = [['Групп', d.groups.length], ['Преподавателей', d.teachers.length], ['Аудиторий', d.classrooms.length],
                   ['Занятий', d.lessons.length], ['Правил перехода', d.transition_rules.length]];
    this.$('#chips').innerHTML = items.map(([n, v]) => `<span class="chip">${n}: <b>${v}</b></span>`).join('');

    const br = Object.entries(d.settings.breaks_minutes);
    let h = '';
    if (br.length) {
      h += '<div class="muted" style="margin-bottom:4px">Перемены между парами</div>' +
        br.map(([k, v]) => `<div class="rule"><span>${e(k.replace('-', ' → '))} пара</span><b>${e(v)} мин</b></div>`).join('');
    }
    if (d.transition_rules.length) {
      h += '<div class="muted" style="margin:10px 0 4px">Время перехода между аудиториями</div>' +
        d.transition_rules.map(r => `<div class="rule"><span>${e(r.from)} → ${e(r.to)}</span><b>${e(r.minutes)} мин</b></div>`).join('');
    }
    this.$('#rules').innerHTML = h;
  },

  /** Список значений фильтра под текущий режим просмотра. */
  fillFilter() {
    const s = App.store, d = s.data;
    const opts = s.viewBy === 'g' ? d.groups.map(g => [g, g])
               : s.viewBy === 't' ? d.teachers.map(t => [t.id, t.name])
               : d.classrooms.map(r => [r.id, r.id]);
    this.$('#viewVal').innerHTML = opts.map(([v, t]) => `<option value="${this.esc(v)}">${this.esc(t)}</option>`).join('');
    s.viewVal = opts[0][0];
  },

  /** Пересчитывает конфликты и перерисовывает всё, что от них зависит. */
  refresh() {
    const s = App.store;
    if (s.data) {
      const res = App.validator.check(s.lessons);
      s.penalty = res.penalty;
      s.conflicts = res.conflicts;
    }
    const hard = s.conflicts.filter(c => c.h), soft = s.conflicts.filter(c => !c.h);
    this.$('#statLessons').textContent = s.lessons.length;
    this.$('#statHard').textContent = hard.length;
    this.$('#statSoft').textContent = soft.length;
    this.$('#statScore').textContent = s.lessons.length ? s.penalty : '—';
    this.$('#statHardBox').className = 'stat ' + (s.lessons.length && !hard.length ? 'ok' : hard.length ? 'bad' : '');
    this.$('#icsBtn').disabled = this.$('#jsonBtn').disabled = !s.lessons.length;
    this.renderGrid();
    this.renderConflicts(hard, soft);
  },

  renderGrid() {
    const s = App.store, el = this.$('#grid'), e = this.esc;
    if (!s.data) { el.innerHTML = '<div class="empty"><div class="icon">📂</div>Загрузите JSON с данными или откройте пример</div>'; return; }
    if (!s.lessons.length) { el.innerHTML = '<div class="empty"><div class="icon">⚡</div>Нажмите «Сгенерировать расписание»</div>'; return; }

    const hardIds = new Set(), softIds = new Set();
    s.conflicts.forEach(c => c.ids.forEach(i => (c.h ? hardIds : softIds).add(i)));
    const field = { g: 'group', t: 'teacher_id', r: 'classroom' }[s.viewBy];
    const sub = l => s.viewBy === 'g' ? `${l.teacher} · ${l.classroom}`
                   : s.viewBy === 't' ? `${l.group} · ${l.classroom}`
                   : `${l.group} · ${l.teacher}`;
    const { days, pairs_per_day } = s.data.settings;

    let h = '<table class="grid"><tr><th class="time"></th>' + days.map(d => `<th>${e(d)}</th>`).join('') + '</tr>';
    for (let pair = 1; pair <= pairs_per_day; pair++) {
      const time = App.config.PAIR_TIMES[pair - 1];
      h += `<tr><th class="time">${pair} пара${time ? '<br>' + time : ''}</th>`;
      days.forEach(day => {
        const cards = s.lessons.filter(l => l[field] === s.viewVal && l.day === day && l.pair === pair).map(l => {
          const cls = hardIds.has(l.id) ? 'bad' : softIds.has(l.id) ? 'soft' : '';
          return `<div class="lesson c${s.subjectColor[l.subject] ?? 0} ${cls}" draggable="true" data-id="${l.id}">` +
                 `<b>${e(l.subject)}</b><span>${e(sub(l))}</span></div>`;
        }).join('');
        h += `<td data-day="${e(day)}" data-pair="${pair}">${cards}</td>`;
      });
      h += '</tr>';
    }
    el.innerHTML = h + '</table>';
  },

  renderConflicts(hard, soft) {
    const el = this.$('#conflicts'), s = App.store;
    if (!s.lessons.length) { el.innerHTML = '<div class="muted">Пока нечего проверять.</div>'; return; }
    if (!s.conflicts.length) { el.innerHTML = '<div class="conflict ok">✔ Накладок, «окон» и нарушений времени перехода не найдено</div>'; return; }
    el.innerHTML = [...hard, ...soft].map(c =>
      `<div class="conflict ${c.h ? '' : 'soft'}"><span>${c.h ? '⛔' : '⚠'}</span><span>${this.esc(c.tx)}</span></div>`).join('');
  }
};
