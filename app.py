"""Веб-сервер: отдаёт фронтенд и принимает запросы на генерацию расписания.

Адреса:
  GET  /              — новый интерфейс диспетчера (папка frontend/)
  POST /api/generate  — JSON с данными -> JSON с расписанием (его вызывает фронтенд)
  GET/POST /classic   — старая страница с загрузкой файла (прототип, оставлена как есть)

Фронтенд лежит в той же Flask-программе, поэтому браузер видит один адрес
и настраивать CORS не нужно.
"""
import json
from flask import Flask, jsonify, render_template, request
from scheduler import generate_schedule

# static_folder="frontend" + static_url_path="" => файлы из frontend/ доступны с корня:
# /css/styles.css, /js/main.js и т.д.
app = Flask(__name__, static_folder="frontend", static_url_path="")

REQUIRED_KEYS = ["settings", "groups", "teachers", "classrooms", "lessons"]


@app.route("/")
def home():
    return app.send_static_file("index.html")


@app.route("/api/generate", methods=["POST"])
def api_generate():
    """Тело запроса: {"data": <содержимое input.json>, "generations": 300}.
    Ответ: {"penalty": int, "conflicts": [str], "schedule": [ {...пара...} ]}."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
        return jsonify(error="Ожидается JSON вида {\"data\": {...}, \"generations\": 300}"), 400

    data = payload["data"]
    missing = [k for k in REQUIRED_KEYS if k not in data]
    if missing:
        return jsonify(error="В данных нет разделов: " + ", ".join(missing)), 400

    try:
        generations = int(payload.get("generations", 300))
        generations = max(1, min(generations, 5000))  # защита от слишком долгих запросов
        result = generate_schedule(data, generations)
    except Exception as e:  # любая ошибка алгоритма отдаётся фронту текстом
        return jsonify(error=f"Ошибка генерации: {e}"), 400

    return jsonify(result)


# ---- старый прототип: страница с формой загрузки файла (без изменений логики) ----
@app.route("/classic", methods=["GET", "POST"])
def classic():
    result = None
    error = None
    if request.method == "POST":
        file = request.files.get("json_file")
        if not file or file.filename == "":
            error = "Выберите JSON-файл с ограничениями"
        else:
            try:
                data = json.load(file)
                result = generate_schedule(data)
            except Exception as e:
                error = f"Ошибка чтения файла: {e}"
    return render_template("index.html", result=result, error=error)


if __name__ == "__main__":
    app.run(debug=True)
