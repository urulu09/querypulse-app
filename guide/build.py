"""Builds the free "Guía SQL" PDF (public/guia-sql.pdf), the lead magnet that
@querypulse.es DMs to everyone who comments GUIA on a carousel.

Run with any Python that has Pillow, e.g. the bot's venv:
  ~/devops-shorts-bot/venv/bin/python guide/build.py
Every query here runs on the app's own schemas (customers, orders, products, employees).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "guia-sql.pdf"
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
PAGES = [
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
    d.text((M, H - 70), "Guía SQL · Query Pulse", font=f(26), fill=DIM)
    d.text((W - M, H - 70), f"{n}/{total}", font=f(26), fill=DIM, anchor="ra")
    d.text((W // 2, H - 70), "@querypulse.es", font=f(26), fill=PINK, anchor="ma")
    return img, d


def cover(total):
    img, d = base(1, total)
    d.text((M, 170), "QUERY PULSE", font=f(46), fill=CYAN)
    y = 300
    for line in ["Guía SQL", "para tu primer", "trabajo de datos"]:
        d.text((M, y), line, font=f(118), fill=TEXT if line != "Guía SQL" else CYAN)
        y += 140
    y += 30
    for line in wrap(d, "Las consultas que de verdad usarás: filtros, GROUP BY, JOINs, CTE, funciones ventana, los 8 errores típicos y preguntas de entrevista.", f(40, "body"), W - 2 * M):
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
    for line in ["Ahora, practica.", "La teoría se olvida;", "las consultas que escribes, no."]:
        d.text((W // 2, y), line, font=f(76 if y == 300 else 52), fill=TEXT if y == 300 else DIM, anchor="ma")
        y += 110 if y == 300 else 72
    y += 60
    d.rounded_rectangle((M, y, W - M, y + 520), 34, fill=PANEL, outline=CYAN, width=3)
    lines = [("Query Pulse", f(64), CYAN), ("20 retos SQL que se corrigen al instante", f(38, "body"), TEXT),
             ("+ simulador de terminal Linux y Docker", f(38, "body"), TEXT), ("Gratis · sin registro · en tu móvil", f(38, "body"), DIM),
             ("urulu09.github.io/querypulse-app", f(40, "mono"), PINK)]
    cy = y + 70
    for text, font, color in lines:
        d.text((W // 2, cy), text, font=font, fill=color, anchor="ma")
        cy += 92
    d.text((W // 2, y + 620), "Un consejo de SQL y DevOps cada día en Instagram:", font=f(36, "body"), fill=DIM, anchor="ma")
    d.text((W // 2, y + 680), "@querypulse.es", font=f(56), fill=PINK, anchor="ma")
    return img


def build():
    total = len(PAGES) + 2
    pages = [cover(total)] + [content(p, i + 2, total) for i, p in enumerate(PAGES)] + [outro(total, total)]
    OUT.parent.mkdir(exist_ok=True)
    pages[0].save(OUT, "PDF", resolution=150, save_all=True, append_images=pages[1:])
    print(f"{OUT} ({OUT.stat().st_size // 1024} KB, {len(pages)} pages)")


if __name__ == "__main__":
    build()
