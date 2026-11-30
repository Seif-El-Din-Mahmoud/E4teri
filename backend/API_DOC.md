# Delivery System API Documentation

A comprehensive, production-grade RESTful API reference for the **Tools Project Delivery System**.

---

## Table of Contents

1. [Overview & Architecture](#1-overview--architecture)
2. [Base URL & Configuration](#2-base-url--configuration)
3. [Authentication & Authorization (RBAC)](#3-authentication--authorization-rbac)
4. [Standard Response & Error Formats](#4-standard-response--error-formats)
5. [Database Schema & Entity Relationships](#5-database-schema--entity-relationships)
6. [Order Lifecycle & State Transitions](#6-order-lifecycle--state-transitions)
7. [Endpoints Summary Matrix](#7-endpoints-summary-matrix)
8. [API Endpoint Specifications](#8-api-endpoint-specifications)
   - [8.1 Utility: Health Check](#81-utility-health-check)
   - [8.2 Feature #1: User Registration](#82-feature-1-user-registration)
   - [8.3 Feature #2: User Login](#83-feature-2-user-login)
   - [8.3.1 Feature 2.1: Me](#831-feature-21-user-me)
   - [8.4 Feature #3 & #4: Create Order](#84-feature-3--4-create-order)
   - [8.5 Feature #5: My Orders (Business)](#85-feature-5-my-orders-business)
   - [8.6 Feature #6.1: Order Details (Business)](#86-feature-61-order-details-business)
   - [8.7 Feature #6.2: Cancel Pending Order (Business)](#87-feature-62-cancel-pending-order-business)
   - [8.8 Feature #7.1: Assigned Orders (Courier)](#88-feature-71-assigned-orders-courier)
   - [8.9 Feature #7.2: Accept or Decline Assignment (Courier)](#89-feature-72-accept-or-decline-assignment-courier)
   - [8.10 Feature #8: Update Order Status (Courier)](#810-feature-8-update-order-status-courier)
   - [8.11 Feature #9.1: Retrieve All Orders (Admin)](#811-feature-91-retrieve-all-orders-admin)
   - [8.12 Feature #9.2: Update Order (Admin)](#812-feature-92-update-order-admin)
   - [8.13 Feature #9.3: Delete Order (Admin)](#813-feature-93-delete-order-admin)
   - [8.14 Feature #10.1: Assign / Reassign Courier (Admin)](#814-feature-101-assign--reassign-courier-admin)
   - [8.15 Feature #10.2: Retrieve Courier Assignments (Admin)](#815-feature-102-retrieve-courier-assignments-admin)
   - [8.16 Feature #10.3: List Couriers (Admin)](#816-feature-103-list-couriers-admin)
9. [End-to-End Workflow & Postman Guide](#9-end-to-end-workflow--postman-guide)

---

## 1. Overview & Architecture

The **Delivery System** provides an end-to-end logistics platform connecting:
- **Business Users**: Place orders with package details, track their active deliveries, inspect courier details, and cancel pending orders.
- **Couriers**: Receive order assignments, accept or decline incoming tasks, and advance orders sequentially through delivery stages (`picked_up` → `in_transit` → `delivered`).
- **Administrators**: Maintain platform-wide visibility, reassign couriers, adjust order states, and remove records.

### Key Architectural Highlights
- **Framework**: Express.js with custom middleware pipelines (`httpLogger`, `protect`, `restrictTo`, validation, and ownership verification).
- **ORM**: Sequelize v6 targeting MySQL v8.
- **Atomicity**: Order creation executes inside database transactions (`sequelize.transaction()`). If package creation fails, the entire transaction rolls back.
- **Cascading Constraints**: Pending order cancellations and admin deletions cascade through foreign keys and Sequelize hooks to clean up related packages and assignment rows.
- **Centralized Logging**: Winston logger with colored terminal formatting across multiple levels (`error`, `warn`, `info`, `http`, `db`, `debug`).

---

## 2. Base URL & Configuration

- **Default Local URL**: `http://localhost:4000`
- **Port**: Configurable via the `PORT` variable in `.env`.

### Environment Variables (.env)
| Variable | Description | Example |
|---|---|---|
| `PORT` | Application server port | `4000` |
| `DB_HOST` | MySQL database host | `localhost` or `127.0.0.1` |
| `DB_PORT` | MySQL database port | `3306` |
| `DB_USERNAME` | MySQL database user | `root` |
| `DB_PASSWORD` | MySQL user password | `secret` |
| `DB_NAME` | MySQL database schema name | `delivery_db` |
| `DB_DIALECT` | Sequelize dialect | `mysql` |
| `JWT_SECRET` | Secret key used to sign and verify JWTs | `your_super_secret_jwt_key` |
| `JWT_EXPIRATION` | Expiry duration for issued JWTs | `1d` or `24h` |

---

## 3. Authentication & Authorization (RBAC)

Authentication is handled via **JSON Web Tokens (JWT)**.

### Token Transmission
All protected routes require an `Authorization` HTTP header with the `Bearer` scheme:
```http
Authorization: Bearer <your_jwt_token>
```

### Role-Based Access Control (RBAC)
User accounts belong to exactly one of three roles:
1. `business`: Can create orders, view own order list, inspect own order details, and cancel pending orders.
2. `courier`: Can view orders assigned to them, accept or decline assignments, and advance delivery statuses.
3. `admin`: Has global oversight over all orders, can update or delete orders, assign/reassign couriers, and list couriers.

### Token Verification Flow
1. The `protect` middleware extracts the token from `Authorization: Bearer <token>`.
2. Verifies token validity and signature using `JWT_SECRET`.
3. Checks if the decoded user (`id`) still exists in the `users` table.
4. Mounts the Sequelize user instance onto `req.user`.
5. The `restrictTo(...roles)` middleware verifies whether `req.user.role` matches the route requirements. If not, returns `403 Forbidden`.

---

## 4. Standard Response & Error Formats

### 4.1 Success Response Schema
All successful endpoints return a standard envelope:
```json
{
  "status": "success",
  "message": "Human-readable description of the result",
  "data": { ... }
}
```
*(Note: Some operations such as delete or cancel return `{ status: "success", message: "..." }` without a `data` block).*

### 4.2 Error Response Schema
All error responses generated by application logic or the global error handler conform to:
```json
{
  "status": "fail" | "error" | "Error",
  "data": {
    "message": "Specific error explanation"
  }
}
```

### 4.3 HTTP Status Codes
| Code | Reason | Meaning in System |
|:---:|---|---|
| `200` | OK | Request succeeded (retrieve, update, respond, delete). |
| `201` | Created | Resource successfully created (register, create order). |
| `400` | Bad Request | Validation failure, missing fields, or invalid state transition. |
| `401` | Unauthorized | Missing, invalid, or expired JWT, or invalid login credentials. |
| `403` | Forbidden | Insufficient role permissions or ownership mismatch. |
| `404` | Not Found | Resource (user or order) does not exist in the database. |
| `500` | Internal Server Error | Unexpected server or database exception. |

---

## 5. Database Schema & Entity Relationships

### 5.1 Tables Definition

#### Table: `users`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique identifier for the user |
| `name` | `STRING` | NOT NULL | User or company name |
| `email` | `STRING` | NOT NULL, UNIQUE | User login email |
| `password` | `STRING` | NOT NULL | Bcrypt-hashed password (salt 10) |
| `phone_number` | `STRING` | NOT NULL, UNIQUE | Contact phone number |
| `role` | `ENUM('business','courier','admin')` | NOT NULL | System authorization role |
| `createdAt` | `DATETIME` | NOT NULL | Record creation timestamp |
| `updatedAt` | `DATETIME` | NOT NULL | Record modification timestamp |

#### Table: `orders`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `INTEGER` | Primary Key, Auto-increment | Unique order identifier |
| `pickup_address` | `STRING` | NOT NULL | Full pickup location address |
| `dropoff_address` | `STRING` | NOT NULL | Full dropoff destination address |
| `business_id` | `INTEGER` | NOT NULL, FK → `users.id` | ID of the business user who created the order (`onDelete: SET NULL`, `onUpdate: CASCADE`) |
| `order_status` | `ENUM('pending','picked_up','in_transit','delivered')` | NOT NULL | Current delivery state |
| `delivery_time` | `DATETIME` | NOT NULL | Target delivery date and time |
| `createdAt` | `DATETIME` | NOT NULL | Record creation timestamp |
| `updatedAt` | `DATETIME` | NOT NULL | Record modification timestamp |

#### Table: `packages`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `order_id` | `INTEGER` | NOT NULL, FK → `orders.id` | Associated order ID (`onDelete: CASCADE`, `onUpdate: CASCADE`) |
| `package_name` | `STRING` | NOT NULL | Descriptive name of the package |
| `customer_name` | `STRING` | NOT NULL | Recipient's full name |
| `customer_number` | `STRING` | NOT NULL | Recipient's contact telephone |
| `price` | `INTEGER` | NOT NULL | Value or cash-on-delivery amount |
| `createdAt` | `DATETIME` | NOT NULL | Record creation timestamp |
| `updatedAt` | `DATETIME` | NOT NULL | Record modification timestamp |

#### Table: `assigned_to`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `courier_id` | `INTEGER` | Primary Key, FK → `users.id` | ID of assigned courier (`onDelete: SET NULL`, `onUpdate: CASCADE`) |
| `order_id` | `INTEGER` | Primary Key, FK → `orders.id` | ID of assigned order (`onDelete: SET NULL`, `onUpdate: CASCADE`) |
| `accepted` | `BOOLEAN` | NULLABLE | Acceptance flag: `false` on initial assignment, `true` after courier accepts |
| `createdAt` | `DATETIME` | NOT NULL | Record creation timestamp |
| `updatedAt` | `DATETIME` | NOT NULL | Record modification timestamp |

### 5.2 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "places (business_id)"
    USERS ||--o{ ASSIGNED_TO : "assigned (courier_id)"
    ORDERS ||--|| PACKAGES : "has one (order_id) [CASCADE]"
    ORDERS ||--o{ ASSIGNED_TO : "assigned to (order_id)"

    USERS {
        int id PK
        string name
        string email UK
        string password
        string phone_number UK
        enum role
        datetime createdAt
        datetime updatedAt
    }

    ORDERS {
        int id PK
        string pickup_address
        string dropoff_address
        int business_id FK
        enum order_status
        datetime delivery_time
        datetime createdAt
        datetime updatedAt
    }

    PACKAGES {
        int order_id FK
        string package_name
        string customer_name
        string customer_number
        int price
        datetime createdAt
        datetime updatedAt
    }

    ASSIGNED_TO {
        int courier_id PK,FK
        int order_id PK,FK
        boolean accepted
        datetime createdAt
        datetime updatedAt
    }
```

---

## 6. Order Lifecycle & State Transitions

### 6.1 Status State Machine
Courier status progression is strictly enforced by the backend (`STATUS_FLOW`):

```mermaid
stateDiagram-v2
    [*] --> pending: Order Created (Business)
    
    pending --> assigned: Admin assigns Courier (accepted = false)
    assigned --> assigned: Admin reassigns (accepted resets to false)
    assigned --> pending: Courier declines (assignment record deleted)
    assigned --> accepted: Courier accepts (accepted = true)
    
    accepted --> picked_up: Courier PATCH /status ('picked_up')
    picked_up --> in_transit: Courier PATCH /status ('in_transit')
    in_transit --> delivered: Courier PATCH /status ('delivered')
    delivered --> [*]: Completed

    pending --> [*]: Business DELETE /api/order/:id (Cancelled)
```

### 6.2 Transition Rules
1. **Creation**: When a business creates an order, its status defaults to `pending`.
2. **Assignment**: An admin assigns an order to a courier (`POST /api/admin/assign-courier`). `accepted` defaults to `false`.
3. **Acceptance Requirement**: A courier **cannot** update the order's status until they accept it via `PATCH /api/order/:id/respond` (`accepted: true`).
4. **Decline Action**: If a courier declines (`accepted: false`), the `assigned_to` row is deleted, allowing an admin to assign another courier.
5. **Enforced Status Progression**:
   - `pending` → `picked_up`
   - `picked_up` → `in_transit`
   - `in_transit` → `delivered`
   - *Skipping stages or moving backwards is rejected with a `400 Bad Request`.*
6. **Cancellation**: A business user may only cancel an order if its status is currently `pending`. Once moved beyond `pending`, cancellation is blocked.
7. **Admin Direct Update**: Administrators can modify `order_status` directly via `PATCH /api/admin/:id`.

---

## 7. Endpoints Summary Matrix

| Feature # | Method | Path | Access / Role | Description |
|:---:|:---:|---|:---:|---|
| **Utility** | `GET` | `/health` | Public | System health check and liveness verification |
| **#1** | `POST` | `/api/user/auth/register` | Public | Register new user account (`business`, `courier`, or `admin`) |
| **#2** | `POST` | `/api/user/auth/login` | Public | Authenticate credentials and return signed JWT token |
| **#2.1** | `GET` | `/api/user/me` | Private (any role) | Retrieve the logged-in user's profile (name, email, role, phone) |
| **#4** | `POST` | `/api/order` | Private (`business`) | Atomically create an order and package record |
| **#5** | `GET` | `/api/order` | Private (`business`) | Retrieve all orders created by the authenticated business |
| **#6.1** | `GET` | `/api/order/:id` | Private (`business` owner) | Retrieve detailed order, package, and courier assignment info |
| **#6.2** | `DELETE` | `/api/order/:id` | Private (`business` owner) | Cancel and remove a pending order (cascades to package) |
| **#7.1** | `GET` | `/api/order/courier/assigned` | Private (`courier`) | Retrieve all orders assigned to the authenticated courier |
| **#7.2** | `PATCH` | `/api/order/:id/respond` | Private (Assigned `courier`) | Accept (`true`) or decline (`false`) an assigned order |
| **#8** | `PATCH` | `/api/order/:id/status` | Private (Assigned `courier`) | Advance order delivery status (`picked_up`, `in_transit`, `delivered`) |
| **#9.1** | `GET` | `/api/admin` | Private (`admin`) | Retrieve all orders system-wide with package and courier assignment info |
| **#9.2** | `PATCH` | `/api/admin/:id` | Private (`admin`) | Update order fields / status directly |
| **#9.3** | `DELETE` | `/api/admin/:id` | Private (`admin`) | Delete order and clean up assignments and package |
| **#10.1** | `POST` | `/api/admin/assign-courier` | Private (`admin`) | Assign or reassign an order to a courier |
| **#10.2** | `GET` | `/api/admin/get-courier-assignments/:id` | Private (`admin`) | Retrieve all assignment records for a specific courier ID |
| **#10.3** | `GET` | `/api/admin/get-couriers` | Private (`admin`) | List all couriers (id, name, phone) for the assign dropdown |

---

## 8. API Endpoint Specifications

---

### 8.1 Utility: Health Check

Verify that the application server is up and responsive.

- **URL**: `/health`
- **Method**: `GET`
- **Access**: Public
- **Headers**: None

#### cURL Example
```bash
curl -X GET http://localhost:4000/health
```

#### Success Response (`200 OK`)
```text
OK
```

---

### 8.2 Feature #1: User Registration

Register a new user account with role-based attributes and password hashing.

- **URL**: `/api/user/auth/register`
- **Method**: `POST`
- **Access**: Public
- **Headers**:
  - `Content-Type: application/json`

#### Request Body Schema
| Field | Type | Required | Description / Rules |
|---|---|:---:|---|
| `name` | `string` | Yes | User full name or business organization name |
| `email` | `string` | Yes | Unique email address |
| `password` | `string` | Yes | Raw plaintext password (stored as bcrypt hash with salt 10) |
| `phone_number` | `string` | Yes | Unique telephone contact number |
| `role` | `string` | Yes | User role. Must match regex: `^(business\|admin\|courier)$` |

#### Request Body Example
```json
{
  "name": "Acme Business Inc",
  "email": "business@acme.com",
  "password": "Password123!",
  "phone_number": "01012345678",
  "role": "business"
}
```

#### cURL Example
```bash
curl -X POST http://localhost:4000/api/user/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Business Inc",
    "email": "business@acme.com",
    "password": "Password123!",
    "phone_number": "01012345678",
    "role": "business"
  }'
```

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "User registered successfully",
  "data": {
    "user_id": 1,
    "role": "business",
    "name": "Acme Business Inc",
    "email": "business@acme.com"
  }
}
```

#### Error Responses
- **`400 Bad Request` — Missing Fields**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "All fields are required"
    }
  }
  ```
- **`400 Bad Request` — Duplicate Email**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "User already exists"
    }
  }
  ```
- **`400 Bad Request` — Duplicate Phone**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Phone number already exists"
    }
  }
  ```
- **`400 Bad Request` — Invalid Role**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Invalid role. Allowed roles: business, admin, courier"
    }
  }
  ```
- **`500 Internal Server Error` — Encryption Failure**:
  ```json
  {
    "status": "error",
    "data": {
      "message": "Error encrypting password"
    }
  }
  ```

---

### 8.3 Feature #2: User Login

Authenticate existing user credentials and receive a signed JWT.

- **URL**: `/api/user/auth/login`
- **Method**: `POST`
- **Access**: Public
- **Headers**:
  - `Content-Type: application/json`

#### Request Body Schema
| Field | Type | Required | Description |
|---|---|:---:|---|
| `email` | `string` | Yes | Registered user email address |
| `password` | `string` | Yes | User plaintext password |

#### Request Body Example
```json
{
  "email": "business@acme.com",
  "password": "Password123!"
}
```

#### cURL Example
```bash
curl -X POST http://localhost:4000/api/user/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "business@acme.com",
    "password": "Password123!"
  }'
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "User logged in successfully",
  "data": {
    "user_id": 1,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### Error Responses
- **`404 Not Found` — User Not Found**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "User not found"
    }
  }
  ```
- **`401 Unauthorized` — Invalid Password**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Invalid password"
    }
  }
  ```

---

### 8.3.1 Feature #2.1: User Me

Retrieve the profile of the currently authenticated user. The frontend calls this right after login to learn the user's name and role.

- **URL**: `/api/user/me`
- **Method**: `GET`
- **Access**: Private (any authenticated role)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/user/me \
  -H "Authorization: Bearer <TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "User details retrieved successfully",
  "data": {
    "user_id": 1,
    "name": "user",
    "email": "user@user.com",
    "role": "business",
    "phone_number": "010"
  }
}
```

#### Error Responses
- **`401 Unauthorized`**: Token missing, expired or invalid.
  ```json
  {
    "status": "fail",
    "data": {
      "message": "You are not logged in! Please log in to get access."
    }
  }
  ```
- **`404 Not Found`**: The user no longer exists.

---

### 8.4 Feature #3 & #4: Create Order

Atomically insert an order and its associated package into the database inside a transaction.

- **URL**: `/api/order`
- **Method**: `POST`
- **Access**: Private (Role: `business`)
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <TOKEN>`

#### Request Body Schema
```json
{
  "order": {
    "pickup_address": "string (required)",
    "dropoff_address": "string (required)",
    "delivery_time": "ISO-8601 string (required)"
  },
  "package": {
    "package_name": "string (required)",
    "customer_name": "string (required)",
    "customer_number": "string (required)",
    "price": "number >= 0 (required)"
  }
}
```

| Object | Field | Type | Description |
|---|---|---|---|
| `order` | `pickup_address` | `string` | Address where the package is collected |
| `order` | `dropoff_address` | `string` | Final delivery address |
| `order` | `delivery_time` | `string` | Target delivery time in ISO format (e.g. `2026-10-25T14:00:00.000Z`) |
| `package` | `package_name` | `string` | Label/title of the parcel |
| `package` | `customer_name` | `string` | Name of the recipient |
| `package` | `customer_number` | `string` | Phone number of the recipient |
| `package` | `price` | `number` | Positive integer representing price/cash amount |

#### Request Body Example
```json
{
  "order": {
    "pickup_address": "123 Nile Street, Dokki, Giza",
    "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
    "delivery_time": "2026-10-25T14:00:00.000Z"
  },
  "package": {
    "package_name": "Smart Watch Box",
    "customer_name": "Ahmed Mohamed",
    "customer_number": "01098765432",
    "price": 850
  }
}
```

#### cURL Example
```bash
curl -X POST http://localhost:4000/api/order \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <BUSINESS_TOKEN>" \
  -d '{
    "order": {
      "pickup_address": "123 Nile Street, Dokki, Giza",
      "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
      "delivery_time": "2026-10-25T14:00:00.000Z"
    },
    "package": {
      "package_name": "Smart Watch Box",
      "customer_name": "Ahmed Mohamed",
      "customer_number": "01098765432",
      "price": 850
    }
  }'
```

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "Order created successfully",
  "data": {
    "order": {
      "id": 1,
      "pickup_address": "123 Nile Street, Dokki, Giza",
      "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
      "business_id": 1,
      "order_status": "pending",
      "delivery_time": "2026-10-25T14:00:00.000Z",
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-23T18:12:00.000Z"
    },
    "package": {
      "order_id": 1,
      "package_name": "Smart Watch Box",
      "customer_name": "Ahmed Mohamed",
      "customer_number": "01098765432",
      "price": 850,
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-23T18:12:00.000Z"
    }
  }
}
```

#### Error Responses
- **`400 Bad Request` — Missing Objects**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Both order and package objects are required"
    }
  }
  ```
- **`400 Bad Request` — Missing Order Fields**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Order fields required: pickup_address, dropoff_address, delivery_time"
    }
  }
  ```
- **`400 Bad Request` — Missing Package Fields**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Package fields required: customer_name, customer_number, price, package_name"
    }
  }
  ```
- **`400 Bad Request` — Invalid Delivery Time**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Invalid delivery_time format"
    }
  }
  ```
- **`400 Bad Request` — Invalid Price**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Price must be a valid positive number"
    }
  }
  ```
- **`401 Unauthorized`**: Missing or invalid token.
- **`403 Forbidden`**: Role is not `business`.

---

### 8.5 Feature #5: My Orders (Business)

Retrieve all orders created by the currently authenticated business account.

- **URL**: `/api/order`
- **Method**: `GET`
- **Access**: Private (Role: `business`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/order \
  -H "Authorization: Bearer <BUSINESS_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Orders retrieved successfully",
  "data": {
    "orders": [
      {
        "id": 1,
        "pickup_address": "123 Nile Street, Dokki, Giza",
        "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
        "business_id": 1,
        "order_status": "pending",
        "delivery_time": "2026-10-25T14:00:00.000Z",
        "createdAt": "2026-10-23T18:12:00.000Z",
        "updatedAt": "2026-10-23T18:12:00.000Z"
      }
    ]
  }
}
```

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `business`.

---

### 8.6 Feature #6.1: Order Details (Business)

Retrieve full details of an order owned by the business, including its package and assigned courier information.

- **URL**: `/api/order/:id`
- **Method**: `GET`
- **Access**: Private (Role: `business`, Order Owner)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Unique Order ID (`integer`)

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/order/1 \
  -H "Authorization: Bearer <BUSINESS_TOKEN>"
```

#### Success Response (`200 OK`) — When Courier is Assigned
```json
{
  "status": "success",
  "message": "Order details retrieved successfully",
  "data": {
    "order": {
      "id": 1,
      "pickup_address": "123 Nile Street, Dokki, Giza",
      "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
      "business_id": 1,
      "order_status": "pending",
      "delivery_time": "2026-10-25T14:00:00.000Z",
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-23T18:12:00.000Z"
    },
    "package": {
      "order_id": 1,
      "package_name": "Smart Watch Box",
      "customer_name": "Ahmed Mohamed",
      "customer_number": "01098765432",
      "price": 850,
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-23T18:12:00.000Z"
    },
    "courier": {
      "courier": {
        "id": 2,
        "name": "Mohamed Courier",
        "phone_number": "01012345679"
      },
      "accepted": true
    }
  }
}
```

> **Note**: If no courier is assigned to this order, the `courier` field is `null`.

#### Error Responses
- **`403 Forbidden` — Not Order Owner**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "You do not have permission to access this order"
    }
  }
  ```
- **`404 Not Found` — Order ID Not Found**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Order not found"
    }
  }
  ```

---

### 8.7 Feature #6.2: Cancel Pending Order (Business)

Cancel and permanently remove a pending order. Deleting the order record triggers a cascading delete of the associated package record.

- **URL**: `/api/order/:id`
- **Method**: `DELETE`
- **Access**: Private (Role: `business`, Order Owner)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Unique Order ID (`integer`)

#### cURL Example
```bash
curl -X DELETE http://localhost:4000/api/order/1 \
  -H "Authorization: Bearer <BUSINESS_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Order cancelled and removed from database successfully"
}
```

#### Error Responses
- **`400 Bad Request` — Non-Pending Status**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Only pending orders can be cancelled"
    }
  }
  ```
- **`403 Forbidden` — Not Order Owner**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "You do not have permission to access this order"
    }
  }
  ```
- **`404 Not Found`**: Order does not exist.

---

### 8.8 Feature #7.1: Assigned Orders (Courier)

Retrieve all orders currently assigned to the authenticated courier, including package information and the assignment acceptance status.

- **URL**: `/api/order/courier/assigned`
- **Method**: `GET`
- **Access**: Private (Role: `courier`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/order/courier/assigned \
  -H "Authorization: Bearer <COURIER_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Assigned orders retrieved successfully",
  "data": {
    "orders": [
      {
        "id": 1,
        "pickup_address": "123 Nile Street, Dokki, Giza",
        "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
        "business_id": 1,
        "order_status": "pending",
        "delivery_time": "2026-10-25T14:00:00.000Z",
        "createdAt": "2026-10-23T18:12:00.000Z",
        "updatedAt": "2026-10-23T18:12:00.000Z",
        "Package": {
          "order_id": 1,
          "package_name": "Smart Watch Box",
          "customer_name": "Ahmed Mohamed",
          "customer_number": "01098765432",
          "price": 850,
          "createdAt": "2026-10-23T18:12:00.000Z",
          "updatedAt": "2026-10-23T18:12:00.000Z"
        },
        "accepted": false
      }
    ]
  }
}
```

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `courier`.

---

### 8.9 Feature #7.2: Accept or Decline Assignment (Courier)

Respond to an assigned order. Accepting marks the assignment as confirmed (`accepted: true`). Declining removes the `assigned_to` record so an admin can reassign the order.

- **URL**: `/api/order/:id/respond`
- **Method**: `PATCH`
- **Access**: Private (Role: `courier`, must be assigned to `:id`)
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Unique Order ID (`integer`)

#### Request Body Schema
| Field | Type | Required | Description |
|---|---|:---:|---|
| `accepted` | `boolean` | Yes | `true` to accept the assignment; `false` to decline |

#### Request Body Example
```json
{
  "accepted": true
}
```

#### cURL Example (Accept)
```bash
curl -X PATCH http://localhost:4000/api/order/1/respond \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <COURIER_TOKEN>" \
  -d '{
    "accepted": true
  }'
```

#### Success Responses (`200 OK`)
- **When Accepted (`accepted: true`)**:
  ```json
  {
    "status": "success",
    "message": "Order accepted successfully"
  }
  ```
- **When Declined (`accepted: false`)**:
  ```json
  {
    "status": "success",
    "message": "Order declined successfully"
  }
  ```

#### Error Responses
- **`400 Bad Request` — Non-Boolean Value**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "\"accepted\" is required and must be true or false"
    }
  }
  ```
- **`400 Bad Request` — Already Accepted**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "You have already accepted this order"
    }
  }
  ```
- **`400 Bad Request` — Delivery Started**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Cannot respond: order is already 'picked_up'"
    }
  }
  ```
- **`403 Forbidden` — Not Assigned to Courier**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "This order is not assigned to you"
    }
  }
  ```
- **`404 Not Found`**: Order ID not found.

---

### 8.10 Feature #8: Update Order Status (Courier)

Move an assigned and accepted order to its next sequential delivery stage.

- **URL**: `/api/order/:id/status`
- **Method**: `PATCH`
- **Access**: Private (Role: `courier`, must be assigned and accepted)
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Unique Order ID (`integer`)

#### Request Body Schema
| Field | Type | Required | Allowed Values |
|---|---|:---:|---|
| `order_status` | `string` | Yes | `"picked_up"`, `"in_transit"`, `"delivered"` |

> **State Machine Progression**:
> - `pending` → `picked_up`
> - `picked_up` → `in_transit`
> - `in_transit` → `delivered`
> 
> *The order must have `accepted: true` before calling this endpoint.*

#### Request Body Example
```json
{
  "order_status": "picked_up"
}
```

#### cURL Example
```bash
curl -X PATCH http://localhost:4000/api/order/1/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <COURIER_TOKEN>" \
  -d '{
    "order_status": "picked_up"
  }'
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Order status updated successfully",
  "data": {
    "order": {
      "id": 1,
      "pickup_address": "123 Nile Street, Dokki, Giza",
      "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
      "business_id": 1,
      "order_status": "picked_up",
      "delivery_time": "2026-10-25T14:00:00.000Z",
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-24T09:30:00.000Z"
    }
  }
}
```

#### Error Responses
- **`400 Bad Request` — Disallowed Status String**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "order_status must be one of: picked_up, in_transit, delivered"
    }
  }
  ```
- **`400 Bad Request` — Not Accepted First**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "You must accept the order before updating its status"
    }
  }
  ```
- **`400 Bad Request` — Invalid State Transition**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Invalid status change: order is 'pending', the next allowed status is 'picked_up'"
    }
  }
  ```
- **`400 Bad Request` — Already Delivered**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "This order is already delivered"
    }
  }
  ```
- **`403 Forbidden`**: Order is not assigned to the authenticated courier.
- **`404 Not Found`**: Order ID does not exist.

---

### 8.11 Feature #9.1: Retrieve All Orders (Admin)

Retrieve all orders across the entire platform, including all accepted courier assignments.

- **URL**: `/api/admin`
- **Method**: `GET`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/admin \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Orders retrieved successfully",
  "data": {
    "orders": [
      {
        "id": 1,
        "pickup_address": "123 Nile Street, Dokki, Giza",
        "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
        "business_id": 1,
        "order_status": "pending",
        "delivery_time": "2026-10-25T14:00:00.000Z",
        "createdAt": "2026-10-23T18:12:00.000Z",
        "updatedAt": "2026-10-23T18:12:00.000Z",
        "Package": {
          "id": 1,
          "order_id": 1,
          "package_name": "Smart Watch Box",
          "customer_name": "Ahmed Mohamed",
          "customer_number": "01098765432",
          "price": 850
        },
        "assignments": [],
        "courier": {
          "courier": { "id": 3, "name": "Mohamed Courier", "phone_number": "01012345679" },
          "accepted": false
        }
      },
      {
        "id": 2,
        "pickup_address": "10 Main Street, Cairo",
        "dropoff_address": "20 Second Street, Giza",
        "business_id": 2,
        "order_status": "pending",
        "delivery_time": "2026-10-26T12:00:00.000Z",
        "createdAt": "2026-10-24T10:00:00.000Z",
        "updatedAt": "2026-10-24T10:00:00.000Z",
        "Package": {
          "id": 2,
          "order_id": 2,
          "package_name": "Shoes",
          "customer_name": "Sara Ali",
          "customer_number": "01055555555",
          "price": 300
        },
        "assignments": [],
        "courier": null
      }
    ]
  }
}
```

> **Note**: The `assignments` array contains accepted courier assignments (`accepted: true`). Orders without accepted assignments return an empty array `[]`.

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `admin`.

---

### 8.12 Feature #9.2: Update Order (Admin)

Directly update fields of an order by ID (e.g. adjust `order_status` or details).

- **URL**: `/api/admin/:id`
- **Method**: `PATCH`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Order ID (`integer`)

#### Request Body Schema
| Field | Type | Required | Description |
|---|---|:---:|---|
| `order_status` | `string` | Yes | Target order status |

#### Request Body Example
```json
{
  "order_status": "in_transit"
}
```

#### cURL Example
```bash
curl -X PATCH http://localhost:4000/api/admin/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -d '{
    "order_status": "in_transit"
  }'
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Order updated successfully",
  "data": {
    "order": {
      "id": 1,
      "pickup_address": "123 Nile Street, Dokki, Giza",
      "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
      "business_id": 1,
      "order_status": "in_transit",
      "delivery_time": "2026-10-25T14:00:00.000Z",
      "createdAt": "2026-10-23T18:12:00.000Z",
      "updatedAt": "2026-10-26T12:00:00.000Z"
    }
  }
}
```

#### Error Responses
- **`400 Bad Request` — Missing Field**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Order status is required"
    }
  }
  ```
- **`403 Forbidden`**: Role is not `admin`.

---

### 8.13 Feature #9.3: Delete Order (Admin)

Permanently delete an order from the database regardless of its status. Automatically removes related courier assignments and cascades to packages.

- **URL**: `/api/admin/:id`
- **Method**: `DELETE`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: Order ID (`integer`)

#### cURL Example
```bash
curl -X DELETE http://localhost:4000/api/admin/1 \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Order deleted from database successfully"
}
```

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `admin`.

---

### 8.14 Feature #10.1: Assign / Reassign Courier (Admin)

Assign an order to a courier or reassign it to a different courier.

- **URL**: `/api/admin/assign-courier`
- **Method**: `POST`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <TOKEN>`

#### Request Body Schema
| Field | Type | Required | Description |
|---|---|:---:|---|
| `order_id` | `integer` | Yes | Existing Order ID to assign |
| `courier_id` | `integer` | Yes | User ID of a registered user with `role === 'courier'` |

#### Request Body Example
```json
{
  "order_id": 1,
  "courier_id": 3
}
```

#### cURL Example
```bash
curl -X POST http://localhost:4000/api/admin/assign-courier \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -d '{
    "order_id": 1,
    "courier_id": 3
  }'
```

#### Success Responses (`200 OK`)
- **Initial Assignment**:
  ```json
  {
    "status": "success",
    "message": "Order assigned to courier successfully",
    "data": {
      "order": {
        "id": 1,
        "pickup_address": "123 Nile Street, Dokki, Giza",
        "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
        "business_id": 1,
        "order_status": "pending",
        "delivery_time": "2026-10-25T14:00:00.000Z",
        "createdAt": "2026-10-23T18:12:00.000Z",
        "updatedAt": "2026-10-23T18:12:00.000Z"
      },
      "courier_id": 3
    }
  }
  ```
- **Reassignment to a Different Courier**:
  ```json
  {
    "status": "success",
    "message": "Order reassigned to courier successfully",
    "data": {
      "order": {
        "id": 1,
        "pickup_address": "123 Nile Street, Dokki, Giza",
        "dropoff_address": "456 Tahrir Street, Downtown, Cairo",
        "business_id": 1,
        "order_status": "pending",
        "delivery_time": "2026-10-25T14:00:00.000Z",
        "createdAt": "2026-10-23T18:12:00.000Z",
        "updatedAt": "2026-10-23T18:12:00.000Z"
      },
      "courier_id": 4
    }
  }
  ```

#### Error Responses
- **`400 Bad Request` — Invalid Courier ID**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Invalid courier ID"
    }
  }
  ```
  *(Returned if the user ID does not exist or if the user's role is not `"courier"`).*
- **`404 Not Found` — Order Not Found**:
  ```json
  {
    "status": "fail",
    "data": {
      "message": "Order not found"
    }
  }
  ```
- **`403 Forbidden`**: Role is not `admin`.

---

### 8.15 Feature #10.2: Retrieve Courier Assignments (Admin)

Retrieve all order assignments linked to a specific courier user ID.

- **URL**: `/api/admin/get-courier-assignments/:id`
- **Method**: `GET`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`
- **URL Parameters**:
  - `id`: The courier's user ID (`integer`)

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/admin/get-courier-assignments/3 \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Courier assignments retrieved successfully",
  "data": {
    "assignments": [
      {
        "order_id": 1,
        "courier_id": 3,
        "accepted": true,
        "createdAt": "2026-10-23T18:15:00.000Z",
        "updatedAt": "2026-10-23T18:20:00.000Z"
      },
      {
        "order_id": 2,
        "courier_id": 3,
        "accepted": false,
        "createdAt": "2026-10-24T10:05:00.000Z",
        "updatedAt": "2026-10-24T10:05:00.000Z"
      }
    ]
  }
}
```

> **Note**: Returns all assignments (both pending and accepted). Returns `assignments: []` if none exist.

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `admin`.

---
---

### 8.16 Feature #10.3: List Couriers (Admin)

Retrieve every registered courier, so an admin can pick one when assigning an order.

- **URL**: `/api/admin/get-couriers`
- **Method**: `GET`
- **Access**: Private (Role: `admin`)
- **Headers**:
  - `Authorization: Bearer <TOKEN>`

#### cURL Example
```bash
curl -X GET http://localhost:4000/api/admin/get-couriers \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Couriers retrieved successfully",
  "data": {
    "couriers": [
      { "id": 3, "name": "Mohamed Courier", "phone_number": "01012345679" }
    ]
  }
}
```

> Sorted by name. Passwords and emails are never returned. `couriers` is `[]` when no courier is registered.

#### Error Responses
- **`401 Unauthorized`**: Token missing or invalid.
- **`403 Forbidden`**: Role is not `admin`.

---

## 9. End-to-End Workflow & Postman Guide

### 9.1 Complete Delivery Lifecycle Walkthrough

```mermaid
sequenceDiagram
    autonumber
    actor B as Business User
    actor A as Admin User
    actor C as Courier User
    participant API as Delivery System API
    participant DB as MySQL Database

    Note over B,DB: 1. Setup & Order Creation
    B->>API: POST /api/user/auth/register (role: 'business')
    B->>API: POST /api/user/auth/login -> receives business_token
    B->>API: POST /api/order (pickup, dropoff, package, delivery_time)
    API->>DB: Atomically insert Order (pending) & Package
    API-->>B: 201 Created (Order #1)

    Note over A,DB: 2. Assignment by Admin
    A->>API: POST /api/user/auth/login -> receives admin_token
    A->>API: POST /api/admin/assign-courier (order_id: 1, courier_id: 2)
    API->>DB: Insert assigned_to (accepted: false)
    API-->>A: 200 OK

    Note over C,DB: 3. Courier Processing
    C->>API: POST /api/user/auth/login -> receives courier_token
    C->>API: GET /api/order/courier/assigned
    API-->>C: Returns Order #1 (accepted: false)
    C->>API: PATCH /api/order/1/respond { accepted: true }
    API->>DB: Update assigned_to (accepted: true)
    API-->>C: 200 OK

    Note over C,DB: 4. Sequential Delivery Transitions
    C->>API: PATCH /api/order/1/status { order_status: 'picked_up' }
    API->>DB: Update order_status -> 'picked_up'
    API-->>C: 200 OK
    C->>API: PATCH /api/order/1/status { order_status: 'in_transit' }
    API->>DB: Update order_status -> 'in_transit'
    API-->>C: 200 OK
    C->>API: PATCH /api/order/1/status { order_status: 'delivered' }
    API->>DB: Update order_status -> 'delivered'
    API-->>C: 200 OK

    Note over B,DB: 5. Tracking
    B->>API: GET /api/order/1
    API-->>B: Status: 'delivered', Courier Info & Package Details
```
### 9.2 Postman Collection Setup
1. Open Postman and import `postman_collection.json`.
2. Confirm the collection variable `baseUrl` is `http://localhost:4000`.
3. Run the requests in this order. Each login saves its own token, and the order and courier ids are filled in automatically:

| Step | Folder → Request | Saves |
|---|---|---|
| 1 | Auth → Register User (Business), then Login | `token`, `businessId` |
| 2 | Orders → Create Order | `orderId` |
| 3 | Courier → Register User (Courier), then Login (Courier) | `courierToken`, `courierId` |
| 4 | Admin → Register User (Admin), then Login (Admin) | `adminToken`, `adminId` |
| 5 | Admin → Assign Courier to Order | none (uses `orderId`, `courierId`) |
| 6 | Courier → Get Assigned Orders, Accept, then the three status updates | none |
| 7 | Orders → Get Order Details | none (shows the courier and final status) |

Use **Get Me Profile** (in Auth) to confirm a token works. It sends the business `token`, so switch the token in its Authorization tab to test another role. To start over, create a new order. That updates `orderId`.
