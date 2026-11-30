# Delivery System Backend API

A production-grade RESTful API delivery management system built with **Node.js**, **Express**, **Sequelize ORM**, and **MySQL**.

This project provides role-based access control, atomic package handling, courier task assignment and lifecycle tracking, cascading deletions, and centralized logging.

---

## Architecture & Core Features

- **Role-Based Access Control (RBAC)**:
  - `business`: Create orders with package details, inspect own orders, view assigned courier info, and cancel pending orders.
  - `courier`: View assigned orders, accept or decline assignments, and advance delivery statuses sequentially (`picked_up` → `in_transit` → `delivered`).
  - `admin`: System-wide oversight over all orders, assign or reassign couriers to orders, update order status, and delete orders.
- **Atomic Operations**: Order and package creation execute atomically within a database transaction (`sequelize.transaction()`). If package creation fails, the entire transaction rolls back.
- **Strict Delivery Lifecycle**: Couriers must accept an order before advancing its status. Transitions are strictly validated to prevent skipping steps or moving backwards.
- **Ownership Verification**: Middleware ensures business users can only view or cancel orders they created.
- **Cascading Deletions**: Deleting an order automatically cascades to remove the associated package record and courier assignments.
- **Centralized Multi-Level Logging**: Custom Winston logger supporting formatted console logging (`error`, `warn`, `info`, `http`, `db`, `debug`) and HTTP request logging.

---

## Tech Stack

- **Runtime**: [Node.js](https://nodejs.org/) (v18+)
- **Framework**: [Express.js](https://expressjs.com/) (v5)
- **Database**: [MySQL](https://www.mysql.com/) (v8+)
- **ORM**: [Sequelize](https://sequelize.org/) (v6)
- **Authentication**: JWT (JSON Web Tokens) & bcrypt password hashing (10 salt rounds)
- **Logger**: Winston

---

## Database Models & ERD

The system is structured around 4 relational tables:
- **`users`**: User accounts with roles (`business`, `courier`, `admin`).
- **`orders`**: Order records with pickup/dropoff locations, status, and delivery time.
- **`packages`**: One-to-one package details linked to an order (`CASCADE` on delete).
- **`assigned_to`**: Many-to-many junction table tracking courier assignments and acceptance status.

> Refer to [`ERD.png`](./ERD.png) in the repository root for the visual database diagram.

---

## Quick API Overview

| Role | Method | Endpoint | Description |
|---|:---:|---|---|
| **Public** | `GET` | `/health` | Server liveness check |
| **Public** | `POST` | `/api/user/auth/register` | Register user (`business`, `courier`, `admin`) |
| **Public** | `POST` | `/api/user/auth/login` | Login and obtain JWT Bearer token |
| **Private** | `GET` | `/api/user/me` | Get your user details |
| **Business** | `POST` | `/api/order` | Atomically create order & package |
| **Business** | `GET` | `/api/order` | Get orders created by logged-in business |
| **Business** | `GET` | `/api/order/:id` | Get order details with package and courier info |
| **Business** | `DELETE` | `/api/order/:id` | Cancel pending order (cascade deletes package) |
| **Courier** | `GET` | `/api/order/courier/assigned` | Get orders assigned to logged-in courier |
| **Courier** | `PATCH` | `/api/order/:id/respond` | Accept (`true`) or decline (`false`) assignment |
| **Courier** | `PATCH` | `/api/order/:id/status` | Update status (`picked_up`, `in_transit`, `delivered`) |
| **Admin** | `GET` | `/api/admin` | Retrieve all platform orders with accepted couriers |
| **Admin** | `PATCH` | `/api/admin/:id` | Update order status / fields directly |
| **Admin** | `DELETE` | `/api/admin/:id` | Delete order, assignments, and package |
| **Admin** | `POST` | `/api/admin/assign-courier` | Assign or reassign order to courier |
| **Admin** | `GET` | `/api/admin/get-courier-assignments/:id` | Get all assignments for a courier ID |

For comprehensive parameter schemas, request/response examples, and error codes, refer to [`API_DOC.md`](./API_DOC.md).

---

## Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [MySQL Server](https://www.mysql.com/) (v8.0+)
- npm (bundled with Node.js)

### 2. Clone & Install Dependencies
```bash
git clone <repository-url>
cd Tools_ptoject_delivery_system
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root directory:
```env
PORT=4000

DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=your_mysql_password
DB_NAME=delivery_system_db
DB_DIALECT=mysql

JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRATION=1d
```

### 4. Create the MySQL Database
Ensure MySQL is running, then run:
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS delivery_system_db;"
```

### 5. Run the Server

**Development Mode (auto-reload via nodemon):**
```bash
npm run dev
```

**Production Mode:**
```bash
npm start
```

### 6. Verify Health Check
```http
GET http://localhost:4000/health
```
Response: `OK` (200)

---

## Postman Collection

An updated, production-ready Postman collection is included in the project:
- Import [`postman_collection.json`](./postman_collection.json) into Postman.
- Configured with automated test scripts that dynamically extract and save:
  - `{{token}}` & `{{businessId}}` on Business Login
  - `{{courierToken}}` & `{{courierId}}` on Courier Login
  - `{{adminToken}}` & `{{adminId}}` on Admin Login
  - `{{orderId}}` on Create Order
- Grouped into folders: **Auth**, **Orders**, **Courier**, **Admin**, and **Health Check**.

---

## Project Structure

```
├── config/
│   ├── database.js          # Sequelize MySQL connection setup
│   └── logger.js            # Winston logger with custom levels
├── controllers/
│   ├── admin_controller.js  # Admin order & assignment handlers
│   ├── courier_controller.js# Courier response & status flow logic
│   ├── order_controller.js  # Business order & package handlers
│   └── user_controller.js   # User registration & authentication logic
├── middlewares/
│   ├── courier_middleware.js# Courier validation & assignment ownership checks
│   ├── http_logger.js       # HTTP request logger middleware
│   ├── order_middleware.js  # Order validation & ownership verification
│   ├── protect.js           # JWT authentication & role-based access control
│   └── user_middleware.js   # User registration validation & password hashing
├── models/
│   ├── Assigned_to.js       # Courier assignment model (junction table)
│   ├── Orders.js            # Orders model & associations
│   ├── Package.js           # Package model
│   └── Users.js             # Users model
├── repo/
│   ├── courier_repo.js      # Courier data access layer
│   ├── order_repo.js        # Order & package data access layer
│   └── user_repo.js         # User data access layer
├── routes/
│   ├── admin_routes.js      # /api/admin route definitions
│   ├── courier_routes.js    # /api/order courier route definitions
│   ├── order_routes.js      # /api/order business route definitions
│   └── user_routes.js       # /api/user authentication route definitions
├── utils/
│   ├── appError.js          # Custom application error class
│   ├── asyncwrapper.js      # Express async route wrapper
│   └── jwt.js               # JWT signing & verification helpers
├── API_DOC.md               # Complete REST API reference
├── ERD.png                  # Database entity relationship diagram
├── postman_collection.json  # Postman collection v2.1
├── index.js                 # Server entry point
└── package.json             # Project dependencies & scripts
```
