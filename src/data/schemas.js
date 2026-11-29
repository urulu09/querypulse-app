// Sample databases. Each challenge runs against a fresh copy of one of these,
// so users can DROP / DELETE anything without breaking later attempts.

export const SCHEMAS = {
  shop: `
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  joined DATE NOT NULL
);
INSERT INTO customers VALUES
 (1,'María López','Spain','2025-11-02'),
 (2,'John Smith','USA','2025-12-15'),
 (3,'Lucía Fernández','Mexico','2026-01-10'),
 (4,'Mateo García','Spain','2026-01-22'),
 (5,'Emma Brown','UK','2026-02-05'),
 (6,'Sofía Martínez','Argentina','2026-02-18'),
 (7,'Miguel Torres','Spain','2026-03-01'),
 (8,'Ana Ruiz','Colombia','2026-03-12');

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL
);
INSERT INTO products VALUES
 (1,'Laptop Pro 14','Electronics',1299.00),
 (2,'Wireless Mouse','Electronics',25.50),
 (3,'Mechanical Keyboard','Electronics',89.90),
 (4,'SQL Handbook','Books',39.00),
 (5,'Linux Pocket Guide','Books',19.90),
 (6,'Standing Desk','Furniture',349.00),
 (7,'Ergonomic Chair','Furniture',279.00),
 (8,'USB-C Hub','Electronics',45.00),
 (9,'Docker Deep Dive','Books',34.50),
 (10,'Monitor 27','Electronics',219.00);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id),
  product_id INTEGER REFERENCES products(id),
  qty INTEGER NOT NULL,
  order_date DATE NOT NULL,
  status TEXT NOT NULL
);
INSERT INTO orders VALUES
 (1,1,1,1,'2026-01-05','delivered'),
 (2,1,4,2,'2026-01-20','delivered'),
 (3,2,2,1,'2026-02-02','delivered'),
 (4,3,6,1,'2026-02-14','shipped'),
 (5,1,8,1,'2026-03-03','delivered'),
 (6,4,3,1,'2026-03-08','delivered'),
 (7,2,10,2,'2026-03-15','cancelled'),
 (8,6,5,3,'2026-03-21','delivered'),
 (9,3,9,1,'2026-03-29','shipped'),
 (10,2,7,1,'2026-04-02','pending'),
 (11,4,4,1,'2026-04-10','delivered'),
 (12,2,2,2,'2026-04-18','delivered');
`,

  company: `
CREATE TABLE departments (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
INSERT INTO departments VALUES
 (1,'Engineering'),(2,'Marketing'),(3,'Sales'),(4,'Support');

CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  dept_id INTEGER REFERENCES departments(id),
  salary INTEGER NOT NULL,
  manager_id INTEGER REFERENCES employees(id),
  hired DATE NOT NULL
);
INSERT INTO employees VALUES
 (1,'Laura Gómez',1,95000,NULL,'2019-03-01'),
 (2,'Carlos Díaz',1,72000,1,'2021-06-15'),
 (3,'Elena Navarro',1,68000,1,'2022-01-10'),
 (4,'Pablo Herrera',2,61000,1,'2020-09-01'),
 (5,'Marta Jiménez',2,48000,4,'2023-02-20'),
 (6,'Diego Romero',3,55000,1,'2020-04-12'),
 (7,'Valeria Castro',3,52000,6,'2022-11-03'),
 (8,'Andrés Molina',3,47000,6,'2024-01-08'),
 (9,'Paula Ortega',4,42000,1,'2023-07-17'),
 (10,'Javier Rubio',1,72000,2,'2024-05-02');
`,

  ops: `
CREATE TABLE servers (
  id INTEGER PRIMARY KEY,
  hostname TEXT NOT NULL,
  env TEXT NOT NULL,
  region TEXT NOT NULL,
  cpu_cores INTEGER NOT NULL
);
INSERT INTO servers VALUES
 (1,'web-01','prod','eu-west',4),
 (2,'web-02','prod','eu-west',4),
 (3,'api-01','prod','us-east',8),
 (4,'db-01','prod','us-east',16),
 (5,'web-stg','staging','eu-west',2),
 (6,'api-stg','staging','us-east',2),
 (7,'ci-runner','dev','eu-west',8);

CREATE TABLE incidents (
  id INTEGER PRIMARY KEY,
  server_id INTEGER REFERENCES servers(id),
  severity TEXT NOT NULL,
  opened_at DATETIME NOT NULL,
  resolved_at DATETIME
);
INSERT INTO incidents VALUES
 (1,1,'high','2026-03-01 10:00','2026-03-01 11:30'),
 (2,3,'critical','2026-03-04 02:15',NULL),
 (3,4,'medium','2026-03-05 09:00','2026-03-05 09:40'),
 (4,5,'low','2026-03-07 14:00',NULL),
 (5,3,'high','2026-03-09 18:20','2026-03-09 20:00'),
 (6,2,'critical','2026-03-10 07:45',NULL);

CREATE TABLE deploys (
  id INTEGER PRIMARY KEY,
  server_id INTEGER REFERENCES servers(id),
  version TEXT NOT NULL,
  deployed_at DATETIME NOT NULL,
  success INTEGER NOT NULL
);
INSERT INTO deploys VALUES
 (1,1,'v1.4.0','2026-03-02 12:00',1),
 (2,2,'v1.4.0','2026-03-02 12:05',1),
 (3,3,'v2.1.0','2026-03-04 01:50',0),
 (4,3,'v2.1.1','2026-03-04 03:10',1),
 (5,5,'v1.5.0-rc','2026-03-06 16:00',1),
 (6,6,'v2.2.0-rc','2026-03-08 10:00',0),
 (7,6,'v2.2.0-rc2','2026-03-08 11:30',0),
 (8,4,'v9.3','2026-03-11 22:00',1),
 (9,7,'v0.9','2026-03-12 09:00',1),
 (10,5,'v1.5.0-rc2','2026-03-13 15:00',0);
`,
};
