INSERT INTO customers (id, name, email) VALUES 
(1, 'John Doe', 'john@example.com'),
(2, 'Jane Smith', 'jane@example.com'),
(3, 'Bob Johnson', 'bob@example.com'),
(4, 'Alice Brown', 'alice@example.com'),
(5, 'David Lee', 'david@example.com'),
(6, 'Emily Davis', 'emily@example.com'),
(7, 'Michael Wilson', 'michael@example.com'),
(8, 'Sarah Taylor', 'sarah@example.com'),
(9, 'Robert Anderson', 'robert@example.com'),
(10, 'Jessica Clark', 'jessica@example.com');


-- 1. Insertar Productos de Prueba
INSERT INTO products (sku, name, price_cents, stock) VALUES
('LAP-DEL-001', 'Laptop Dell XPS 13', 120000, 10),
('MOU-LOG-002', 'Mouse Logitech MX Master 3', 9900, 50),
('KEY-COR-003', 'Teclado Corsair K70', 15000, 25),
('MON-LG-004', 'Monitor LG 27GL850', 45000, 15),
('HEA-SON-005', 'Audífonos Sony WH-1000XM4', 35000, 30);

-- 2. Insertar Órdenes de Prueba (Simulando diferentes fechas y estados)
-- Nota: Asegúrate de que el customer_id exista en tu microservicio de Customers
INSERT INTO orders (customer_id, status, total_cents, created_at) VALUES
(1, 'CONFIRMED', 129900, '2026-01-15 10:00:00'),
(1, 'CREATED', 35000, NOW()),
(2, 'CANCELED', 9900, '2026-02-01 15:30:00'),
(3, 'CONFIRMED', 45000, '2026-02-03 09:00:00');

-- 3. Insertar Items de las Órdenes
-- Orden 1: Laptop + Mouse
INSERT INTO order_items (order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES
(1, 1, 1, 120000, 120000),
(1, 2, 1, 9900, 9900);

-- Orden 2: Audífonos
INSERT INTO order_items (order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES
(2, 5, 1, 35000, 35000);

-- Orden 3: Mouse (Cancelada)
INSERT INTO order_items (order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES
(3, 2, 1, 9900, 9900);

-- Orden 4: Monitor
INSERT INTO order_items (order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES
(4, 4, 1, 45000, 45000);