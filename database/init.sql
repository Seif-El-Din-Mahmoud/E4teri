CREATE TABLE IF NOT EXISTS users (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(255) NOT NULL,
  email        VARCHAR(255) NOT NULL UNIQUE,
  password     VARCHAR(255) NOT NULL,
  phone_number VARCHAR(255) NOT NULL UNIQUE,
  role         ENUM('business','courier','admin') NOT NULL,
  createdAt    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  pickup_address  VARCHAR(255) NOT NULL,
  dropoff_address VARCHAR(255) NOT NULL,
  business_id     INT NOT NULL,
  order_status    ENUM('pending','picked_up','in_transit','delivered') NOT NULL,
  delivery_time   DATETIME NOT NULL,
  createdAt       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (business_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS packages (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_id        INT NOT NULL,
  customer_name   VARCHAR(255) NOT NULL,
  customer_number VARCHAR(255) NOT NULL,
  price           INT NOT NULL,
  package_name    VARCHAR(255) NOT NULL,
  createdAt       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS assigned_to (
  courier_id INT NOT NULL,
  order_id   INT NOT NULL,
  accepted   TINYINT(1) NULL,
  createdAt  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (courier_id, order_id),
  FOREIGN KEY (courier_id) REFERENCES users(id)  ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- seed data ----------
-- Replace each <HASH> with a real bcrypt hash (see below)
INSERT INTO users (name, email, password, phone_number, role) VALUES
-- Admin user with password 'Admin123!'
  ('Admin',        'admin@example.com',    '$2b$10$qsCkZuBh1Us0sSiMgl/EAuLrE7AdOiJJCTC8aciQv6dlBNWpCdRza','01000000001', 'admin'),
-- Business user with password 'Business123!'
  ('Test Business','business@example.com', '$2b$10$IUMVprzPtmIAstRHXkmMturauV9CgnWFZ6ifnNyX6sFNY8vcUblWq', '01000000002', 'business'),
-- Courier user with password 'Courier123!'
  ('Test Courier', 'courier@example.com',  '$2b$10$t99dSdsp14BD0/1UYV9rnuh7gQWF5vqFObDlK1V5E9IfO3hUX1kHe',  '01000000003', 'courier');

INSERT INTO orders (pickup_address, dropoff_address, business_id, order_status, delivery_time)
VALUES ('1 Pickup St, Giza', '5 Dropoff Ave, Cairo', 2, 'pending', DATE_ADD(NOW(), INTERVAL 1 DAY));

INSERT INTO packages (order_id, customer_name, customer_number, price, package_name)
VALUES (1, 'Sample Customer', '01000000004', 150, 'Sample Package');