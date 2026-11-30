"""Builds the free SQL guide PDFs, the lead magnets DM'd to carousel commenters:
public/guia-sql.pdf (@querypulse.es, keyword GUIA) and public/sql-guide.pdf
(@querypulse, keyword GUIDE).

Run with any Python that has Pillow, e.g. the bot's venv:
  ~/devops-shorts-bot/venv/bin/python guide/build.py
Every query here runs on the app's own schemas (customers, orders, products, employees).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUTS = {"es": ROOT / "public" / "guia-sql.pdf", "en": ROOT / "public" / "sql-guide.pdf"}
PULSI = ROOT / "public" / "pulsi.png"
W, H = 1240, 1754  # A4 at 150 dpi
M = 90

BG = (8, 10, 18)
PANEL = (15, 19, 32)
CODE_BG = (4, 6, 12)
CYAN = (56, 224, 255)
PINK = (255, 55, 190)
TEXT = (238, 242, 250)
DIM = (150, 158, 180)


def _first(paths):
    return next(p for p in paths if Path(p).exists())


SANS = _first(["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"])
BODY = _first(["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"])
MONO = _first(["/System/Library/Fonts/Menlo.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"])


def f(size, kind="sans"):
    return ImageFont.truetype({"sans": SANS, "body": BODY, "mono": MONO}[kind], size)


# (page title, intro, [(card title, code, note)])
PAGES_ES = [
    ("El orden en que SQL lee tu consulta",
     "Escribes SELECT primero, pero el motor lo procesa casi al final. Por eso un alias de SELECT no existe todavía en WHERE.",
     [("Orden lógico", "1 FROM / JOIN\n2 WHERE\n3 GROUP BY\n4 HAVING\n5 SELECT\n6 ORDER BY\n7 LIMIT",
       "ORDER BY sí puede usar los alias de SELECT: va después."),
      ("El error típico", "SELECT price * 1.21 AS con_iva\nFROM products\nWHERE con_iva > 100;   -- error",
       "Solución: repite la expresión (WHERE price * 1.21 > 100) o usa una subconsulta/CTE.")]),
    ("Lo básico que usarás a diario",
     "Filtrar, ordenar y limitar: el 80% de las consultas del día a día.",
     [("Filtrar y ordenar", "SELECT name, price\nFROM products\nWHERE category = 'Electronics'\n  AND price < 100\nORDER BY price DESC\nLIMIT 5;",
       "Los textos van entre comillas simples."),
      ("Operadores útiles", "WHERE country IN ('Spain', 'Mexico')\nWHERE order_date BETWEEN '2026-03-01'\n                     AND '2026-03-31'\nWHERE name LIKE 'M%'\nWHERE manager_id IS NULL",
       "NULL nunca es igual a nada: usa IS NULL, no = NULL.")]),
    ("Agrupar: GROUP BY y HAVING",
     "WHERE filtra filas antes de agrupar. HAVING filtra los grupos ya calculados.",
     [("Contar por grupo", "SELECT category, COUNT(*) AS total\nFROM products\nGROUP BY category\nORDER BY total DESC;",
       "Toda columna del SELECT que no esté en una agregación va en GROUP BY."),
      ("Filtrar grupos", "SELECT customer_id, COUNT(*) AS pedidos\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) > 2;",
       "COUNT(*) cuenta filas; COUNT(col) ignora los NULL; COUNT(DISTINCT col) cuenta valores únicos.")]),
    ("JOINs sin miedo",
     "INNER JOIN se queda con lo que cruza. LEFT JOIN conserva todo lo de la izquierda.",
     [("INNER JOIN", "SELECT o.id, c.name\nFROM orders o\nJOIN customers c ON c.id = o.customer_id;",
       "Usa alias cortos (o, c) y califica cada columna."),
      ("Lo que NO tiene pareja", "SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;",
       "Clientes sin pedidos. Si filtras la tabla derecha en WHERE, tu LEFT JOIN se vuelve un INNER JOIN.")]),
    ("Subconsultas y CTE",
     "Divide un problema grande en pasos con nombre. Una CTE (WITH) se lee de arriba abajo.",
     [("Subconsulta", "SELECT name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary)\n                FROM employees);",
       "Empleados que cobran más que la media."),
      ("CTE", "WITH ventas AS (\n  SELECT customer_id, COUNT(*) AS n\n  FROM orders\n  GROUP BY customer_id\n)\nSELECT * FROM ventas WHERE n > 2;",
       "Mismo resultado que HAVING, pero cada paso tiene nombre.")]),
    ("Funciones ventana",
     "Calculan sobre un grupo de filas SIN colapsarlas. La pregunta favorita de entrevistas.",
     [("Top por grupo", "SELECT * FROM (\n  SELECT name, dept_id, salary,\n    ROW_NUMBER() OVER (\n      PARTITION BY dept_id\n      ORDER BY salary DESC) AS rn\n  FROM employees\n) t\nWHERE rn = 1;",
       "El mejor pagado de cada departamento. RANK() deja huecos con empates; DENSE_RANK() no."),
      ("Total acumulado", "SELECT order_date, qty,\n  SUM(qty) OVER (ORDER BY order_date)\n    AS acumulado\nFROM orders;",
       "LAG(qty) OVER (ORDER BY order_date) trae el valor de la fila anterior.")]),
    ("CASE, NULL y fechas",
     "Clasifica, limpia y agrupa por periodos.",
     [("Clasificar con CASE", "SELECT name,\n  CASE WHEN price >= 500 THEN 'premium'\n       WHEN price >= 100 THEN 'medio'\n       ELSE 'básico' END AS gama\nFROM products;",
       "CASE se evalúa en orden: la primera condición verdadera gana."),
      ("NULL y fechas", "SELECT e.name,\n  COALESCE(m.name, '(sin jefe)') AS jefe\nFROM employees e\nLEFT JOIN employees m ON m.id = e.manager_id;\n\nSELECT strftime('%Y-%m', order_date) AS mes,\n       COUNT(*)\nFROM orders GROUP BY mes;",
       "Fechas en SQLite: strftime. En PostgreSQL: date_trunc('month', order_date).")]),
    ("8 errores que todos cometemos",
     "Revisa esta lista antes de decir \"SQL está mal\".",
     [("", "1  = NULL en lugar de IS NULL\n2  Olvidar una columna en GROUP BY\n3  Filtrar agregados en WHERE (va en HAVING)\n4  LEFT JOIN + WHERE en la tabla derecha\n5  Usar un alias de SELECT en WHERE\n6  JOIN sin ON completo: filas duplicadas\n7  COUNT(col) creyendo que cuenta NULL\n8  SELECT * en tablas enormes",
       "")]),
    ("Preguntas de entrevista",
     "Respuestas cortas que puedes dar en voz alta.",
     [("", "¿WHERE vs HAVING?\n  WHERE filtra filas; HAVING, grupos.\n¿INNER vs LEFT JOIN?\n  LEFT conserva las filas sin pareja.\n¿UNION vs UNION ALL?\n  UNION quita duplicados; ALL no (más rápido).\n¿RANK vs DENSE_RANK?\n  RANK deja huecos tras un empate.\n¿Qué hace un índice?\n  Evita leer toda la tabla al buscar.\n¿DELETE vs TRUNCATE?\n  TRUNCATE vacía la tabla de golpe.",
       "")]),
]


PAGES_EN = [
    ("The order SQL reads your query in",
     "You write SELECT first, but the engine runs it near the end. That is why a SELECT alias does not exist yet in WHERE.",
     [("Logical order", "1 FROM / JOIN\n2 WHERE\n3 GROUP BY\n4 HAVING\n5 SELECT\n6 ORDER BY\n7 LIMIT",
       "ORDER BY can use SELECT aliases: it runs after SELECT."),
      ("The classic mistake", "SELECT price * 1.21 AS with_vat\nFROM products\nWHERE with_vat > 100;   -- error",
       "Fix: repeat the expression (WHERE price * 1.21 > 100) or use a subquery/CTE.")]),
    ("The basics you will use every day",
     "Filter, sort and limit: 80% of everyday queries.",
     [("Filter and sort", "SELECT name, price\nFROM products\nWHERE category = 'Electronics'\n  AND price < 100\nORDER BY price DESC\nLIMIT 5;",
       "Text goes in single quotes."),
      ("Handy operators", "WHERE country IN ('Spain', 'Mexico')\nWHERE order_date BETWEEN '2026-03-01'\n                     AND '2026-03-31'\nWHERE name LIKE 'M%'\nWHERE manager_id IS NULL",
       "NULL never equals anything: use IS NULL, not = NULL.")]),
    ("Grouping: GROUP BY and HAVING",
     "WHERE filters rows before grouping. HAVING filters the groups once they are computed.",
     [("Count per group", "SELECT category, COUNT(*) AS total\nFROM products\nGROUP BY category\nORDER BY total DESC;",
       "Every SELECT column that is not inside an aggregate goes in GROUP BY."),
      ("Filter groups", "SELECT customer_id, COUNT(*) AS orders\nFROM orders\nGROUP BY customer_id\nHAVING COUNT(*) > 2;",
       "COUNT(*) counts rows; COUNT(col) skips NULLs; COUNT(DISTINCT col) counts unique values.")]),
    ("JOINs without fear",
     "INNER JOIN keeps what matches. LEFT JOIN keeps everything on the left.",
     [("INNER JOIN", "SELECT o.id, c.name\nFROM orders o\nJOIN customers c ON c.id = o.customer_id;",
       "Use short aliases (o, c) and qualify every column."),
      ("Rows with NO match", "SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;",
       "Customers with no orders. Filter the right table in WHERE and your LEFT JOIN turns into an INNER JOIN.")]),
    ("Subqueries and CTEs",
     "Split a big problem into named steps. A CTE (WITH) reads top to bottom.",
     [("Subquery", "SELECT name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary)\n                FROM employees);",
       "Employees who earn more than the average."),
      ("CTE", "WITH per_customer AS (\n  SELECT customer_id, COUNT(*) AS n\n  FROM orders\n  GROUP BY customer_id\n)\nSELECT * FROM per_customer WHERE n > 2;",
       "Same result as HAVING, but every step has a name.")]),
    ("Window functions",
     "They compute over a group of rows WITHOUT collapsing them. Interviewers love them.",
     [("Top per group", "SELECT * FROM (\n  SELECT name, dept_id, salary,\n    ROW_NUMBER() OVER (\n      PARTITION BY dept_id\n      ORDER BY salary DESC) AS rn\n  FROM employees\n) t\nWHERE rn = 1;",
       "The best-paid person in each department. RANK() leaves gaps after ties; DENSE_RANK() does not."),
      ("Running total", "SELECT order_date, qty,\n  SUM(qty) OVER (ORDER BY order_date)\n    AS running_total\nFROM orders;",
       "LAG(qty) OVER (ORDER BY order_date) brings the previous row's value.")]),
    ("CASE, NULL and dates",
     "Classify, clean up and group by period.",
     [("Classify with CASE", "SELECT name,\n  CASE WHEN price >= 500 THEN 'premium'\n       WHEN price >= 100 THEN 'mid'\n       ELSE 'basic' END AS tier\nFROM products;",
       "CASE is checked in order: the first true condition wins."),
      ("NULL and dates", "SELECT e.name,\n  COALESCE(m.name, '(no manager)') AS manager\nFROM employees e\nLEFT JOIN employees m ON m.id = e.manager_id;\n\nSELECT strftime('%Y-%m', order_date) AS month,\n       COUNT(*)\nFROM orders GROUP BY month;",
       "Dates in SQLite: strftime. In PostgreSQL: date_trunc('month', order_date).")]),
    ("8 mistakes we all make",
     "Check this list before blaming SQL.",
     [("", "1  = NULL instead of IS NULL\n2  A column missing from GROUP BY\n3  Filtering aggregates in WHERE (use HAVING)\n4  LEFT JOIN + WHERE on the right table\n5  Using a SELECT alias in WHERE\n6  A JOIN with an incomplete ON: duplicates\n7  Thinking COUNT(col) counts NULLs\n8  SELECT * on huge tables",
       "")]),
    ("Interview questions",
     "Short answers you can say out loud.",
     [("", "WHERE vs HAVING?\n  WHERE filters rows; HAVING, groups.\nINNER vs LEFT JOIN?\n  LEFT keeps rows with no match.\nUNION vs UNION ALL?\n  UNION drops duplicates; ALL does not (faster).\nRANK vs DENSE_RANK?\n  RANK leaves gaps after a tie.\nWhat does an index do?\n  Avoids reading the whole table to find rows.\nDELETE vs TRUNCATE?\n  TRUNCATE empties the table in one go.",
       "")]),
]

COPY = {
    "es": {"footer": "Guía SQL · Query Pulse", "handle": "@querypulse.es", "title": ["Guía SQL", "para tu primer", "trabajo de datos"],
           "cover": "Las consultas que de verdad usarás: filtros, GROUP BY, JOINs, CTE, funciones ventana, los 8 errores típicos y preguntas de entrevista.",
           "outro": ["Ahora, practica.", "La teoría se olvida;", "las consultas que escribes, no."],
           "app": ["20 retos SQL que se corrigen al instante", "+ simulador de terminal Linux y Docker", "Gratis · sin registro · en tu móvil"],
           "daily": "Un consejo de SQL y DevOps cada día en Instagram:", "url": "urulu09.github.io/querypulse-app"},
    "en": {"footer": "SQL Guide · Query Pulse", "handle": "@querypulse", "title": ["SQL Guide", "for your first", "data job"],
           "cover": "The queries you will actually use: filters, GROUP BY, JOINs, CTEs, window functions, the 8 classic mistakes and interview questions.",
           "outro": ["Now, practice.", "You forget theory;", "you remember the queries you write."],
           "app": ["20 SQL challenges with instant feedback", "+ a Linux and Docker terminal simulator", "Free · no sign-up · on your phone"],
           "daily": "A SQL and DevOps tip every day on Instagram:", "url": "urulu09.github.io/querypulse-app/?lang=en"},
}
PAGES = {"es": PAGES_ES, "en": PAGES_EN}
T = COPY["es"]


def wrap(d, text, font, width):
    out = []
    for para in text.split("\n"):
        line = ""
        for w in para.split(" "):
            t = f"{line} {w}".strip()
            if line and d.textlength(t, font=font) > width:
                out.append(line)
                line = w
            else:
                line = t
        out.append(line)
    return out


def base(n, total):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.text((M, H - 70), T["footer"], font=f(26), fill=DIM)
    d.text((W - M, H - 70), f"{n}/{total}", font=f(26), fill=DIM, anchor="ra")
    d.text((W // 2, H - 70), T["handle"], font=f(26), fill=PINK, anchor="ma")
    return img, d


def cover(total):
    img, d = base(1, total)
    d.text((M, 170), "QUERY PULSE", font=f(46), fill=CYAN)
    y = 300
    for i, line in enumerate(T["title"]):
        d.text((M, y), line, font=f(118), fill=CYAN if i == 0 else TEXT)
        y += 140
    y += 30
    for line in wrap(d, T["cover"], f(40, "body"), W - 2 * M):
        d.text((M, y), line, font=f(40, "body"), fill=DIM)
        y += 54
    if PULSI.exists():
        p = Image.open(PULSI).convert("RGBA")
        p.thumbnail((560, 560))
        img.paste(p, ((W - p.width) // 2, H - p.height - 180), p)
    return img


def content(page, n, total):
    title, intro, cards = page
    img, d = base(n, total)
    d.text((M, 110), f"{n - 1:02d}", font=f(40), fill=PINK)
    y = 170
    for line in wrap(d, title, f(70), W - 2 * M):
        d.text((M, y), line, font=f(70), fill=TEXT)
        y += 84
    y += 10
    for line in wrap(d, intro, f(36, "body"), W - 2 * M):
        d.text((M, y), line, font=f(36, "body"), fill=DIM)
        y += 48
    y += 30
    for ctitle, code, note in cards:
        rows = code.split("\n")
        size = 34
        while size > 22 and max(d.textlength(r, font=f(size, "mono")) for r in rows) > W - 2 * M - 80:
            size -= 2
        lh = int(size * 1.45)
        note_lines = wrap(d, note, f(32, "body"), W - 2 * M - 80) if note else []
        h = (70 if ctitle else 40) + len(rows) * lh + 30 + (len(note_lines) * 44 + 20 if note_lines else 0)
        d.rounded_rectangle((M, y, W - M, y + h), 26, fill=PANEL, outline=(36, 52, 80), width=2)
        cy = y + 30
        if ctitle:
            d.text((M + 40, cy), ctitle, font=f(36), fill=CYAN)
            cy += 60
        d.rounded_rectangle((M + 24, cy - 14, W - M - 24, cy + len(rows) * lh + 6), 16, fill=CODE_BG)
        for r in rows:
            d.text((M + 44, cy), r, font=f(size, "mono"), fill=TEXT)
            cy += lh
        cy += 36
        for line in note_lines:
            d.text((M + 40, cy), line, font=f(32, "body"), fill=DIM)
            cy += 44
        y += h + 36
    return img


def outro(n, total):
    img, d = base(n, total)
    y = 300
    for line in T["outro"]:
        d.text((W // 2, y), line, font=f(76 if y == 300 else 52), fill=TEXT if y == 300 else DIM, anchor="ma")
        y += 110 if y == 300 else 72
    y += 60
    d.rounded_rectangle((M, y, W - M, y + 520), 34, fill=PANEL, outline=CYAN, width=3)
    a1, a2, a3 = T["app"]
    lines = [("Query Pulse", f(64), CYAN), (a1, f(38, "body"), TEXT), (a2, f(38, "body"), TEXT), (a3, f(38, "body"), DIM),
             (T["url"], f(36, "mono"), PINK)]
    cy = y + 70
    for text, font, color in lines:
        d.text((W // 2, cy), text, font=font, fill=color, anchor="ma")
        cy += 92
    d.text((W // 2, y + 620), T["daily"], font=f(36, "body"), fill=DIM, anchor="ma")
    d.text((W // 2, y + 680), T["handle"], font=f(56), fill=PINK, anchor="ma")
    return img


def build(lang):
    global T
    T = COPY[lang]
    src, out = PAGES[lang], OUTS[lang]
    total = len(src) + 2
    pages = [cover(total)] + [content(p, i + 2, total) for i, p in enumerate(src)] + [outro(total, total)]
    out.parent.mkdir(exist_ok=True)
    pages[0].save(out, "PDF", resolution=150, save_all=True, append_images=pages[1:])
    print(f"{out} ({out.stat().st_size // 1024} KB, {len(pages)} pages)")
    return pages


if __name__ == "__main__":
    for lang in OUTS:
        build(lang)
