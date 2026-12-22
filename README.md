# Customer Order & Payment Management System

Full-stack MERN application built with **React (Vite)**, **Node.js + Express**, and **MongoDB (Mongoose)**.

## Features
1. **Customer Management**: Create, update, delete, search (name/email/mobile), filter by status, server-side pagination, duplicate email/mobile prevention, and deletion protection for customers with existing orders.
2. **Order & Payment Management**: Create and edit orders with multiple line items, calculate totals on the server, record partial or full payments, and review payment history. Order history can be filtered by payment status and shows 10 orders per page. Overpayments and duplicate transaction references are rejected. Replica-set MongoDB uses a transaction for the order and payment writes; standalone MongoDB uses an atomic order update with rollback if the payment insert fails. A replica set is required for full multi-document transaction guarantees.
3. **Reports & Analytics**: MongoDB aggregations provide customer, order, sales, collections, and outstanding totals. Reports include monthly sales and collections, a chart of the largest outstanding balances, and a customer-wise outstanding table with 10 rows per page. The date range also applies to CSV export.

## Prerequisites
- Node.js (v18+ recommended)
- MongoDB (local instance or MongoDB Atlas URI)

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
- `POST /api/orders/:id/payments` — Record a payment (rejects overpayments and duplicate `transactionRef` values)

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

### Reports & Analytics (KPIs and Charts)
![Reports Top](screenshots/reports-top.png)

### Customer-wise Outstanding Report
![Reports Table](screenshots/reports-table.png)
