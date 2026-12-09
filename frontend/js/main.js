/* main.js — «проводка»: связывает кнопки и поля страницы с модулями приложения. */
(function () {
  const { store, ui, config } = App, $ = ui.$;

  /* ---------- 1. Загрузка данных ---------- */
  function loadData(obj, okText) {
    try { store.setData(obj); }
    catch (e) { ui.toast('Ошибка: ' + e.message); return; }
    ui.renderData();
    ui.fillFilter();
    $('#genBtn').disabled = false;
    $('#genStatus').textContent = 'Данные загружены. Можно запускать генерацию.';
    $('#progressBar').style.width = '0';
    ui.refresh();
    ui.toast(okText);
  }
  function readFile(file) {
    const r = new FileReader();
    r.onload = () => {
      try { loadData(JSON.parse(r.result), 'Файл «' + file.name + '» загружен'); }
      catch (e) { ui.toast('Не удалось прочитать JSON: ' + e.message); }
    };
    r.readAsText(file);
  }
  $('#fileInput').onchange = e => e.target.files[0] && readFile(e.target.files[0]);
  const dz = $('#dropzone');
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]); };
  $('#sampleBtn').onclick = () => loadData(App.sampleData, 'Загружен пример данных');
  $('#templateBtn').onclick = () => App.exporter.template();

  /* ---------- 2. Генерация (UC1) ---------- */
  // по умолчанию — сервер, если страница открыта по http(s); при открытии файла двойным кликом — браузер
  $('#modeSel').value = location.protocol.startsWith('http') ? 'server' : 'browser';
  $('#gens').value = config.GENERATIONS;

  $('#genBtn').onclick = async () => {
    const btn = $('#genBtn'), mode = $('#modeSel').value;
    const gens = Math.max(10, Math.min(5000, +$('#gens').value || config.GENERATIONS));
    btn.disabled = true;
    $('#progressBar').style.width = '0';
    $('#genStatus').textContent = mode === 'server' ? 'Сервер считает расписание…' : 'Считаем в браузере…';
    try {
      const res = await App.api.generate(store.data, gens, mode, p => {   // прогресс есть только в режиме «браузер»
        $('#progressBar').style.width = (p.gen / p.total * 100) + '%';
        $('#genStatus').textContent = `Поколение ${p.gen} из ${p.total} · штраф ${p.penalty}`;
        store.lessons = p.lessons;
        ui.refresh();
      });
      store.lessons = res.schedule;
      ui.refresh();
      $('#progressBar').style.width = '100%';

      const hard = store.conflicts.filter(c => c.h).length;
      let msg = hard ? `Готово, но остались конфликты: ${hard}` : 'Готово: жёстких конфликтов нет';
      msg += ` · штраф ${res.penalty}`;
      if (res.penalty !== store.penalty) {   // страховка: веса штрафов в config.js и scheduler.py разошлись
        msg += ` (проверка на странице: ${store.penalty} — сверьте PENALTY в config.js со scheduler.py)`;
        console.warn('Штраф сервера и страницы не совпал', res.penalty, store.penalty);
      }
      $('#genStatus').textContent = msg;
      ui.toast(hard ? 'Расписание построено с конфликтами' : 'Расписание построено');
    } catch (e) {
      $('#genStatus').textContent = 'Ошибка: ' + e.message;
      ui.toast('Ошибка: ' + e.message);
    }
    btn.disabled = false;
  };

  /* ---------- Фильтр просмотра ---------- */
  $('#viewBy').onclick = e => {
    const b = e.target.closest('button');
    if (!b || !store.data) return;
    document.querySelectorAll('#viewBy button').forEach(x => x.classList.toggle('active', x === b));
    store.viewBy = b.dataset.k;
    ui.fillFilter();
    ui.refresh();
  };
  $('#viewVal').onchange = e => { store.viewVal = e.target.value; ui.refresh(); };

  /* ---------- Ручная правка перетаскиванием (UC4) ---------- */
  const grid = $('#grid');
  grid.addEventListener('dragstart', e => {
    const c = e.target.closest('.lesson');
    if (c) { store.dragId = +c.dataset.id; e.dataTransfer.effectAllowed = 'move'; }
  });
  grid.addEventListener('dragover', e => {
    const td = e.target.closest('td');
    if (td) { e.preventDefault(); td.classList.add('over'); }
  });
  grid.addEventListener('dragleave', e => { const td = e.target.closest('td'); td && td.classList.remove('over'); });
  grid.addEventListener('drop', e => {
    const td = e.target.closest('td');
    if (!td || store.dragId == null) return;
    e.preventDefault();
    const l = store.lessons.find(x => x.id === store.dragId);
    l.day = td.dataset.day;
    l.pair = +td.dataset.pair;
    store.dragId = null;
    ui.refresh();
    const hard = store.conflicts.filter(c => c.h).length;
    ui.toast(hard ? `Пара перенесена, конфликтов: ${hard}` : 'Пара перенесена, конфликтов нет');
  });

  /* ---------- 3. Экспорт (UC5) ---------- */
  $('#icsBtn').onclick = () => {
    App.exporter.ics(store.viewBy === 'g' ? store.viewVal : store.data.groups[0]);
    ui.toast('Файл .ics готов');
  };
  $('#jsonBtn').onclick = () => App.exporter.schedule();

  /* ---------- Тема ---------- */
  const root = document.documentElement, tb = $('#themeBtn');
  function applyTheme(t) {
    root.dataset.theme = t;
    tb.textContent = t === 'dark' ? '☀️' : '🌙';
    tb.title = t === 'dark' ? 'Светлая тема' : 'Тёмная тема';
  }
  let theme = 'light';
  try { theme = localStorage.getItem('theme') || 'light'; } catch (e) {}
  applyTheme(theme);
  tb.onclick = () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(theme);
    try { localStorage.setItem('theme', theme); } catch (e) {}
  };

  ui.refresh();
})();
