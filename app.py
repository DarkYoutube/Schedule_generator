import json
from flask import Flask, render_template, request
from scheduler import generate_schedule

app = Flask(__name__)


@app.route("/", methods=["GET", "POST"])
def index():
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
