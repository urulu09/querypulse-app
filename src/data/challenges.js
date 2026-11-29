// SQL challenges. The checker runs `solution` on a fresh copy of the schema and
// compares its rows with the user's rows (column names are ignored, so any alias
// works). `ordered: true` means row order matters too.
// `wrong` is a plausible mistake used by scripts/check-challenges.mjs to make
// sure the checker actually rejects incorrect answers.

export const CHALLENGES = [
  {
    id: 'select-all',
    level: 1,
    schema: 'shop',
    title: { es: 'Tu primer SELECT', en: 'Your first SELECT' },
    task: {
      es: 'Muestra todas las columnas y todas las filas de la tabla customers.',
      en: 'Show every column and every row of the customers table.',
    },
    hint: { es: 'SELECT * FROM tabla;', en: 'SELECT * FROM table;' },
    starter: 'SELECT ',
    solution: 'SELECT * FROM customers;',
    wrong: 'SELECT name FROM customers;',
  },
  {
    id: 'where-country',
    level: 1,
    schema: 'shop',
    title: { es: 'Filtrar con WHERE', en: 'Filter with WHERE' },
    task: {
      es: "Muestra el name de los clientes cuyo country es 'Spain'.",
      en: "Show the name of customers whose country is 'Spain'.",
    },
    hint: {
      es: "Los textos van entre comillas simples: WHERE country = 'Spain'",
      en: "Text goes in single quotes: WHERE country = 'Spain'",
    },
    starter: 'SELECT name\nFROM customers\n',
    solution: "SELECT name FROM customers WHERE country = 'Spain';",
    wrong: "SELECT name FROM customers WHERE country = 'Mexico';",
  },
  {
    id: 'order-limit',
    level: 1,
    schema: 'shop',
    ordered: true,
    title: { es: 'Top 3 más caros', en: 'Top 3 most expensive' },
    task: {
      es: 'Muestra name y price de los 3 productos más caros, del más caro al más barato.',
      en: 'Show name and price of the 3 most expensive products, from most to least expensive.',
    },
    hint: { es: 'ORDER BY price DESC LIMIT 3', en: 'ORDER BY price DESC LIMIT 3' },
    starter: 'SELECT name, price\nFROM products\n',
    solution: 'SELECT name, price FROM products ORDER BY price DESC LIMIT 3;',
    wrong: 'SELECT name, price FROM products ORDER BY price ASC LIMIT 3;',
  },
  {
    id: 'distinct',
    level: 1,
    schema: 'shop',
    title: { es: 'Valores únicos', en: 'Unique values' },
    task: {
      es: 'Lista las categorías de productos sin repetir ninguna.',
      en: 'List the product categories without repeating any.',
    },
    hint: { es: 'SELECT DISTINCT columna ...', en: 'SELECT DISTINCT column ...' },
    starter: 'SELECT ',
    solution: 'SELECT DISTINCT category FROM products;',
    wrong: 'SELECT category FROM products;',
  },
  {
    id: 'count',
    level: 1,
    schema: 'shop',
    title: { es: 'Contar filas', en: 'Count rows' },
    task: {
      es: '¿Cuántos pedidos hay en total en la tabla orders? Devuelve un solo número.',
      en: 'How many orders are there in the orders table? Return a single number.',
    },
    hint: { es: 'COUNT(*) cuenta todas las filas.', en: 'COUNT(*) counts every row.' },
    starter: 'SELECT ',
    solution: 'SELECT COUNT(*) FROM orders;',
    wrong: 'SELECT COUNT(DISTINCT customer_id) FROM orders;',
  },
  {
    id: 'and-filter',
    level: 1,
    schema: 'shop',
    title: { es: 'Varias condiciones', en: 'Multiple conditions' },
    task: {
      es: "Muestra el name de los productos de categoría 'Electronics' que cuestan menos de 100.",
      en: "Show the name of products in the 'Electronics' category that cost less than 100.",
    },
    hint: { es: 'Combina condiciones con AND.', en: 'Combine conditions with AND.' },
    starter: 'SELECT name\nFROM products\nWHERE ',
    solution: "SELECT name FROM products WHERE category = 'Electronics' AND price < 100;",
    wrong: "SELECT name FROM products WHERE category = 'Electronics' OR price < 100;",
  },
  {
    id: 'like',
    level: 1,
    schema: 'shop',
    title: { es: 'Buscar con LIKE', en: 'Search with LIKE' },
    task: {
      es: "Muestra el name de los clientes cuyo nombre empieza por 'M'.",
      en: "Show the name of customers whose name starts with 'M'.",
    },
    hint: { es: "% significa «cualquier texto»: LIKE 'M%'", en: "% means 'any text': LIKE 'M%'" },
    starter: 'SELECT name\nFROM customers\n',
    solution: "SELECT name FROM customers WHERE name LIKE 'M%';",
    wrong: "SELECT name FROM customers WHERE name LIKE '%M%';",
  },
  {
    id: 'between-dates',
    level: 2,
    schema: 'shop',
    title: { es: 'Rango de fechas', en: 'Date range' },
    task: {
      es: 'Muestra id y order_date de los pedidos hechos en marzo de 2026.',
      en: 'Show id and order_date of the orders placed in March 2026.',
    },
    hint: {
      es: "Las fechas son texto ISO: BETWEEN '2026-03-01' AND '2026-03-31'",
      en: "Dates are ISO text: BETWEEN '2026-03-01' AND '2026-03-31'",
    },
    starter: 'SELECT id, order_date\nFROM orders\n',
    solution: "SELECT id, order_date FROM orders WHERE order_date BETWEEN '2026-03-01' AND '2026-03-31';",
    wrong: "SELECT id, order_date FROM orders WHERE order_date >= '2026-03-01';",
  },
  {
    id: 'group-count',
    level: 2,
    schema: 'shop',
    title: { es: 'GROUP BY', en: 'GROUP BY' },
    task: {
      es: 'Para cada category, muestra la categoría y cuántos productos tiene.',
      en: 'For each category, show the category and how many products it has.',
    },
    hint: {
      es: 'SELECT category, COUNT(*) ... GROUP BY category',
      en: 'SELECT category, COUNT(*) ... GROUP BY category',
    },
    starter: 'SELECT category, \nFROM products\n',
    solution: 'SELECT category, COUNT(*) FROM products GROUP BY category;',
    wrong: 'SELECT category, COUNT(*) FROM products;',
  },
  {
    id: 'inner-join',
    level: 2,
    schema: 'shop',
    title: { es: 'Tu primer JOIN', en: 'Your first JOIN' },
    task: {
      es: 'Muestra el id de cada pedido junto al name del cliente que lo hizo.',
      en: 'Show the id of each order next to the name of the customer who placed it.',
    },
    hint: {
      es: 'JOIN customers c ON c.id = o.customer_id',
      en: 'JOIN customers c ON c.id = o.customer_id',
    },
    starter: 'SELECT o.id, c.name\nFROM orders o\n',
    solution: 'SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id;',
    wrong: 'SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.product_id;',
  },
  {
    id: 'left-join-null',
    level: 2,
    schema: 'shop',
    title: { es: 'Clientes sin pedidos', en: 'Customers with no orders' },
    task: {
      es: 'Muestra el name de los clientes que nunca han hecho un pedido.',
      en: 'Show the name of customers who have never placed an order.',
    },
    hint: {
      es: 'LEFT JOIN orders y quédate con las filas donde o.id IS NULL.',
      en: 'LEFT JOIN orders and keep the rows where o.id IS NULL.',
    },
    starter: 'SELECT c.name\nFROM customers c\n',
    solution:
      'SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;',
    wrong: 'SELECT DISTINCT c.name FROM customers c JOIN orders o ON o.customer_id = c.id;',
  },
  {
    id: 'having',
    level: 2,
    schema: 'shop',
    title: { es: 'Filtrar grupos con HAVING', en: 'Filter groups with HAVING' },
    task: {
      es: 'Muestra el customer_id y el número de pedidos de los clientes con más de 2 pedidos.',
      en: 'Show customer_id and number of orders for customers with more than 2 orders.',
    },
    hint: {
      es: 'WHERE filtra filas; HAVING filtra grupos: HAVING COUNT(*) > 2',
      en: 'WHERE filters rows; HAVING filters groups: HAVING COUNT(*) > 2',
    },
    starter: 'SELECT customer_id, COUNT(*)\nFROM orders\n',
    solution: 'SELECT customer_id, COUNT(*) FROM orders GROUP BY customer_id HAVING COUNT(*) > 2;',
    wrong: 'SELECT customer_id, COUNT(*) FROM orders GROUP BY customer_id HAVING COUNT(*) >= 2;',
  },
  {
    id: 'revenue',
    level: 2,
    schema: 'shop',
    title: { es: 'Ingresos por categoría', en: 'Revenue per category' },
    task: {
      es: "Calcula los ingresos (qty × price) por category, sin contar los pedidos con status 'cancelled'. Devuelve category y revenue.",
      en: "Compute revenue (qty × price) per category, excluding orders with status 'cancelled'. Return category and revenue.",
    },
    hint: {
      es: "JOIN products, WHERE status <> 'cancelled', SUM(o.qty * p.price), GROUP BY",
      en: "JOIN products, WHERE status <> 'cancelled', SUM(o.qty * p.price), GROUP BY",
    },
    starter: 'SELECT p.category, SUM(o.qty * p.price) AS revenue\nFROM orders o\n',
    solution:
      "SELECT p.category, SUM(o.qty * p.price) AS revenue FROM orders o JOIN products p ON p.id = o.product_id WHERE o.status <> 'cancelled' GROUP BY p.category;",
    wrong:
      'SELECT p.category, SUM(o.qty * p.price) AS revenue FROM orders o JOIN products p ON p.id = o.product_id GROUP BY p.category;',
  },
  {
    id: 'avg-salary',
    level: 2,
    schema: 'company',
    title: { es: 'Salario medio por departamento', en: 'Average salary per department' },
    task: {
      es: 'Muestra el name de cada departamento y el salario medio (AVG) de sus empleados.',
      en: 'Show each department name and the average salary (AVG) of its employees.',
    },
    hint: {
      es: 'JOIN departments d ON d.id = e.dept_id ... GROUP BY d.name',
      en: 'JOIN departments d ON d.id = e.dept_id ... GROUP BY d.name',
    },
    starter: 'SELECT d.name, AVG(e.salary)\nFROM employees e\n',
    solution:
      'SELECT d.name, AVG(e.salary) FROM employees e JOIN departments d ON d.id = e.dept_id GROUP BY d.name;',
    wrong:
      'SELECT d.name, MAX(e.salary) FROM employees e JOIN departments d ON d.id = e.dept_id GROUP BY d.name;',
  },
  {
    id: 'self-join',
    level: 3,
    schema: 'company',
    title: { es: 'Self JOIN: jefes', en: 'Self JOIN: managers' },
    task: {
      es: 'Muestra el name de cada empleado y el name de su jefe (manager_id). Omite a quien no tenga jefe.',
      en: "Show each employee's name and their manager's name (manager_id). Skip anyone without a manager.",
    },
    hint: {
      es: 'Une employees consigo misma con dos alias: e y m.',
      en: 'Join employees to itself with two aliases: e and m.',
    },
    starter: 'SELECT e.name, m.name\nFROM employees e\n',
    solution: 'SELECT e.name, m.name FROM employees e JOIN employees m ON m.id = e.manager_id;',
    wrong: 'SELECT e.name, m.name FROM employees e LEFT JOIN employees m ON m.id = e.manager_id;',
  },
  {
    id: 'subquery',
    level: 3,
    schema: 'company',
    title: { es: 'Subconsulta', en: 'Subquery' },
    task: {
      es: 'Muestra name y salary de los empleados que ganan más que el salario medio de toda la empresa.',
      en: 'Show name and salary of employees who earn more than the company-wide average salary.',
    },
    hint: {
      es: 'WHERE salary > (SELECT AVG(salary) FROM employees)',
      en: 'WHERE salary > (SELECT AVG(salary) FROM employees)',
    },
    starter: 'SELECT name, salary\nFROM employees\n',
    solution: 'SELECT name, salary FROM employees WHERE salary > (SELECT AVG(salary) FROM employees);',
    wrong: 'SELECT name, salary FROM employees WHERE salary > 60000;',
  },
  {
    id: 'case-when',
    level: 3,
    schema: 'company',
    title: { es: 'Clasificar con CASE', en: 'Classify with CASE' },
    task: {
      es: "Muestra name y una columna band: 'high' si salary >= 70000, 'mid' si salary >= 50000, y 'low' en otro caso.",
      en: "Show name and a band column: 'high' if salary >= 70000, 'mid' if salary >= 50000, otherwise 'low'.",
    },
    hint: {
      es: "CASE WHEN salary >= 70000 THEN 'high' WHEN ... ELSE 'low' END",
      en: "CASE WHEN salary >= 70000 THEN 'high' WHEN ... ELSE 'low' END",
    },
    starter: 'SELECT name,\n  CASE\n    \n  END AS band\nFROM employees;',
    solution:
      "SELECT name, CASE WHEN salary >= 70000 THEN 'high' WHEN salary >= 50000 THEN 'mid' ELSE 'low' END AS band FROM employees;",
    wrong:
      "SELECT name, CASE WHEN salary >= 60000 THEN 'high' WHEN salary >= 50000 THEN 'mid' ELSE 'low' END AS band FROM employees;",
  },
  {
    id: 'window-top',
    level: 3,
    schema: 'company',
    title: { es: 'Funciones ventana', en: 'Window functions' },
    task: {
      es: 'Para cada departamento, muestra el name del departamento y el name del empleado mejor pagado.',
      en: 'For each department, show the department name and the name of its highest-paid employee.',
    },
    hint: {
      es: 'RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) en una subconsulta, luego filtra rank = 1.',
      en: 'RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) in a subquery, then filter rank = 1.',
    },
    starter:
      'SELECT d.name, r.name\nFROM (\n  SELECT name, dept_id,\n    RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rk\n  FROM employees\n) r\n',
    solution:
      'SELECT d.name, r.name FROM (SELECT name, dept_id, RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rk FROM employees) r JOIN departments d ON d.id = r.dept_id WHERE r.rk = 1;',
    wrong:
      'SELECT d.name, r.name FROM (SELECT name, dept_id, RANK() OVER (PARTITION BY dept_id ORDER BY salary ASC) AS rk FROM employees) r JOIN departments d ON d.id = r.dept_id WHERE r.rk = 1;',
  },
  {
    id: 'open-incidents',
    level: 2,
    schema: 'ops',
    title: { es: 'DevOps: incidentes abiertos', en: 'DevOps: open incidents' },
    task: {
      es: 'Muestra el hostname y la severity de los incidentes que siguen sin resolver (resolved_at vacío).',
      en: 'Show hostname and severity of incidents that are still unresolved (resolved_at is empty).',
    },
    hint: {
      es: 'NULL no se compara con =. Usa resolved_at IS NULL.',
      en: 'NULL is not compared with =. Use resolved_at IS NULL.',
    },
    starter: 'SELECT s.hostname, i.severity\nFROM incidents i\n',
    solution:
      'SELECT s.hostname, i.severity FROM incidents i JOIN servers s ON s.id = i.server_id WHERE i.resolved_at IS NULL;',
    wrong:
      "SELECT s.hostname, i.severity FROM incidents i JOIN servers s ON s.id = i.server_id WHERE i.severity = 'critical';",
  },
  {
    id: 'deploy-rate',
    level: 3,
    schema: 'ops',
    title: { es: 'DevOps: tasa de éxito de deploys', en: 'DevOps: deploy success rate' },
    task: {
      es: 'Para cada env, muestra el env y el porcentaje de deploys exitosos (success = 1), de 0 a 100, redondeado a 1 decimal.',
      en: 'For each env, show env and the percentage of successful deploys (success = 1), 0–100, rounded to 1 decimal.',
    },
    hint: {
      es: 'Cuidado con la división entera: usa 100.0 * SUM(success) / COUNT(*) y ROUND(..., 1).',
      en: 'Watch out for integer division: use 100.0 * SUM(success) / COUNT(*) and ROUND(..., 1).',
    },
    starter: 'SELECT s.env, \nFROM deploys d\nJOIN servers s ON s.id = d.server_id\n',
    solution:
      'SELECT s.env, ROUND(100.0 * SUM(d.success) / COUNT(*), 1) FROM deploys d JOIN servers s ON s.id = d.server_id GROUP BY s.env;',
    wrong:
      'SELECT s.env, 100 * (SUM(d.success) / COUNT(*)) FROM deploys d JOIN servers s ON s.id = d.server_id GROUP BY s.env;',
  },
];
