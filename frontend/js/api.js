/* api.js — единственное место, где фронтенд общается с бэкендом.
   Запрос:  POST /api/generate   {"data": <input.json>, "generations": 300}
   Ответ:   {"penalty": 0, "conflicts": ["..."], "schedule": [
              {"group","subject","teacher_id","teacher","day","pair","classroom","day_index"} ]}
   day — название дня («Пн»), pair — номер пары с единицы. */
window.App = window.App || {};

App.api = {
  /** mode: 'server' — считает Python, 'browser' — демо в браузере. Возвращает {penalty, conflicts, schedule}. */
  async generate(data, generations, mode, onProgress) {
    if (mode === 'browser') return App.generator.run(data, generations, onProgress);

    let res;
    try {
      res = await fetch(App.config.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, generations })
      });
    } catch (e) {
      throw new Error('Сервер недоступен. Запустите app.py или выберите «В браузере».');
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || ('Сервер ответил ошибкой ' + res.status));
    if (!Array.isArray(json.schedule)) throw new Error('В ответе сервера нет поля schedule');

    // фронтенду нужен id у каждой пары (для перетаскивания и подсветки)
    return { ...json, schedule: json.schedule.map((l, i) => ({ ...l, id: i })) };
  }
};
