import json #библиотека для расшифровки json
from flask import Flask, render_template, request # сам фласк, отрисовка страниц и доступ к данным из браузера
from scheduler import generate_schedule # испорт нашей функции

app = Flask(__name__) # создает экземпляр веб-приложения

# эта строка буквально говорит чтобы пр запуске страницы 
# будет запускаться функция index(). Параметры GET и POST означают что 
# страница может как и просто открываться (GET), так и принимать файлы (POST)
@app.route("/", methods=["GET", "POST"])
def index():
    # Заранее создаем переменные для результата и текста ошибки
    result = None
    error = None

    # Активируется если пользователь нажал кнопку "Отправить файл"
    if request.method == "POST":
        # После того как мы выбрали файл, достает его из данных запроса
        file = request.files.get("json_file")
        # Если файл не прикреплен или оказался пустым
        if not file or file.filename == "":
            error = "Выберите JSON-файл с ограничениями"
        else:
            # Если же мы получили корректный файл, мы его загружаем
            # и отправляет в функцию генерации. Если что-то идет не так, 
            # выкидывает исключение.
            try:
                data = json.load(file)
                result = generate_schedule(data)
            except Exception as e:
                error = f"Ошибка чтения файла: {e}"

    # Сервер берет index.html, подставляет в него result и error
    # и отправляет эту готовую страниц в браузер
    return render_template("index.html", result=result, error=error)

# Если файл запускается напрямую, то включается дебаг мод 
if __name__ == "__main__":
    app.run(debug=True)
