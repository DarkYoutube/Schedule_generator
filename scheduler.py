import random
import copy


def calculate_penalty(schedule, data):
    """Считает сумму штрафов для одного варианта расписания."""
    penalty = 0
    conflicts = []

    breaks = data["settings"]["breaks_minutes"]
    # Словарь правил перехода: {("A-101", "B-405"): 20}
    rules = {(r["from"], r["to"]): r["minutes"] for r in data.get("transition_rules", [])}
    # Словарь недоступности преподов: {"t1": {("Пт", 1), ("Пт", 2)}}
    unavailable = {
        t["id"]: {(u["day"], u["pair"]) for u in t.get("unavailable", [])}
        for t in data["teachers"]
    }

    busy_teachers = set()
    busy_groups = set()
    busy_rooms = set()

    for lesson in schedule:
        slot = (lesson["day"], lesson["pair"])

        # 1. Преподаватель не может в это время (жёсткое ограничение)
        if slot in unavailable.get(lesson["teacher_id"], set()):
            penalty += 100
            conflicts.append(f"Преподаватель занят в {lesson['day']} на {lesson['pair']} паре")

        # 2. Накладка преподавателя
        if (slot, lesson["teacher_id"]) in busy_teachers:
            penalty += 100
            conflicts.append(f"Накладка преподавателя в {lesson['day']} на {lesson['pair']} паре")
        busy_teachers.add((slot, lesson["teacher_id"]))

        # 3. Накладка группы
        if (slot, lesson["group"]) in busy_groups:
            penalty += 100
            conflicts.append(f"Накладка у группы {lesson['group']} в {lesson['day']} на {lesson['pair']} паре")
        busy_groups.add((slot, lesson["group"]))

        # 4. Накладка аудитории
        if (slot, lesson["classroom"]) in busy_rooms:
            penalty += 100
            conflicts.append(f"Аудитория {lesson['classroom']} занята дважды в {lesson['day']} на {lesson['pair']} паре")
        busy_rooms.add((slot, lesson["classroom"]))

    # 5. Проверка времени перехода внутри корпуса (ваша уникальная фича)
    for group in data["groups"]:
        for day in data["settings"]["days"]:
            # Все пары этой группы в этот день, отсортированные по номеру пары
            day_lessons = sorted(
                [l for l in schedule if l["group"] == group and l["day"] == day],
                key=lambda x: x["pair"]
            )
            for i in range(len(day_lessons) - 1):
                curr_l = day_lessons[i]
                next_l = day_lessons[i + 1]

                # Если пары идут подряд (например, 1-я и 2-я)
                if next_l["pair"] - curr_l["pair"] == 1:
                    need_min = rules.get((curr_l["classroom"], next_l["classroom"]), 0)
                    break_key = f"{curr_l['pair']}-{next_l['pair']}"
                    have_min = breaks.get(break_key, 10)

                    if need_min > have_min:
                        penalty += 50
                        conflicts.append(
                            f"Группа {group} ({day}): не успевает перейти из {curr_l['classroom']} в {next_l['classroom']} "
                            f"(нужно {need_min} мин, перемена {have_min} мин)"
                        )
                # Если между парами есть «окно»
                elif next_l["pair"] - curr_l["pair"] > 1:
                    penalty += 10

    return penalty, conflicts


def generate_schedule(data, generations=300):
    """Простой эволюционный алгоритм поиска расписания."""
    days = data["settings"]["days"]
    pairs = list(range(1, data["settings"]["pairs_per_day"] + 1))
    rooms = [r["id"] for r in data["classrooms"]]
    teachers_map = {t["id"]: t["name"] for t in data["teachers"]}

    # Создаём случайное стартовое расписание
    best_schedule = []
    for item in data["lessons"]:
        best_schedule.append({
            "group": item["group"],
            "subject": item["subject"],
            "teacher_id": item["teacher_id"],
            "teacher": teachers_map.get(item["teacher_id"], item["teacher_id"]),
            "day": random.choice(days),
            "pair": random.choice(pairs),
            "classroom": random.choice(rooms)
        })

    best_penalty, best_conflicts = calculate_penalty(best_schedule, data)

    # Цикл поколений
    for _ in range(generations):
        if best_penalty == 0:
            break  # Нашли идеальное расписание, выходим раньше

        # Создаём 20 мутантов от текущего лучшего варианта
        for _ in range(20):
            candidate = copy.deepcopy(best_schedule)
            # Меняем случайную пару в случайный слот или аудиторию
            idx = random.randrange(len(candidate))
            candidate[idx]["day"] = random.choice(days)
            candidate[idx]["pair"] = random.choice(pairs)
            candidate[idx]["classroom"] = random.choice(rooms)

            pen, conf = calculate_penalty(candidate, data)
            if pen < best_penalty:
                best_schedule = candidate
                best_penalty = pen
                best_conflicts = conf

    # Сортируем для красивого вывода
    day_order = {d: i for i, d in enumerate(days)}
    best_schedule.sort(key=lambda x: (x["group"], day_order[x["day"]], x["pair"]))

    return {
        "penalty": best_penalty,
        "conflicts": list(set(best_conflicts)),
        "schedule": best_schedule
    }
