# Customer Order & Payment Management System

Full-stack MERN application built with **React (Vite)**, **Node.js + Express**, and **MongoDB (Mongoose)**.

## Features
1. **Customer Management**: Create, update, delete, search (name/email/mobile), filter by status, server-side pagination, duplicate email/mobile prevention, and deletion protection for customers with existing orders.
2. **Order & Payment Management**: Create/edit/delete eligible orders with multiple line items, server-side calculation (subtotal, discount, GST, grand total with 2-decimal rounding), partial/full payment recording with atomic balance updates to prevent race-condition overpayments, duplicate transaction reference checks, and payment history tracking. Replica-set MongoDB uses a transaction for the order and payment writes; standalone MongoDB uses an atomic order update with rollback if the payment insert fails. Use a replica set for full multi-document transaction guarantees.
3. **Reports & Analytics**: Real-time MongoDB aggregations for KPIs (total customers, orders, sales, payments received, outstanding), monthly sales vs collections chart, customer-wise outstanding report, date range filtering, and CSV export.

## Prerequisites
- Node.js (v18+ recommended)
- MongoDB (Local instance or MongoDB Atlas URI)

## Setup Instructions

### 1. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file in `backend/` (refer to `.env.example`):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/digipeddle_oms
```

Seed the database with 25 customers and 50 orders:
```bash
npm run seed
```

Start the backend server:
```bash
npm start
```
The API will run at `http://localhost:5000`.

### 2. Frontend Setup
Open a new terminal:
```bash
cd frontend
npm install
npm run dev
```
The React app will run at `http://localhost:5173`.

## API Documentation

### Customers
- `GET /api/customers?search=&status=&page=1&limit=10` — Paginated customer list with search & status filter
- `POST /api/customers` — Create customer
- `PUT /api/customers/:id` — Update customer
- `DELETE /api/customers/:id` — Delete customer (blocked if orders exist)

### Orders & Payments
- `GET /api/orders` — List all orders
- `GET /api/orders/:id` — Get order details and linked payment history
- `POST /api/orders` — Create order (totals calculated on backend)
- `PUT /api/orders/:id` — Edit order (blocked if new total < amountPaid)
- `DELETE /api/orders/:id` — Delete order (blocked if payments exist)
- `POST /api/orders/:id/payments` — Record payment atomically (blocks overpayments & duplicate `transactionRef`)

### Reports
- `GET /api/reports/summary?startDate=&endDate=` — KPIs, customer-wise report, and monthly chart data
- `GET /api/reports/export-csv?startDate=&endDate=` — Download filtered customer-wise report as CSV

## Date-Filtered Reporting Note
- **Order totals & customer-wise billing** are filtered using the order `createdAt` date.
- **Payment collections** are filtered using the payment `paymentDate`.


## Screenshots

### Customer Management
![Customer Management](screenshots/customers.png)

### Order & Payment Management
![Orders](screenshots/orders.png)

### Partial Payment (Acceptance Test)
![Partial Payment](screenshots/partial-payment.png)

### Paid Order & Payment History
![Paid Order](screenshots/paid-order.png)

### Reports & Analytics (KPIs & Monthly Chart)
![Reports Top](screenshots/reports-top.png)

### Customer-wise Outstanding Report
![Reports Table](screenshots/reports-table.png)
