require('dotenv').config();
const mongoose = require('mongoose');
const Customer = require('./models/Customer');
const Order = require('./models/Order');
const Payment = require('./models/Payment');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const cities = ['Pune', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Delhi', 'Ahmedabad', 'Jaipur', 'Chennai'];
const firstNames = ['Aarav', 'Priya', 'Rohan', 'Sneha', 'Vikram', 'Ananya', 'Karthik', 'Meera', 'Aditya', 'Pooja', 'Siddharth', 'Neha', 'Rahul', 'Divya', 'Nikhil'];
const lastNames = ['Sharma', 'Patel', 'Kulkarni', 'Verma', 'Deshmukh', 'Nair', 'Reddy', 'Joshi', 'Gupta', 'Mehta'];

const products = [
  { name: 'Business Laptop', price: 40000 },
  { name: '24-inch Monitor', price: 10000 },
  { name: 'Mechanical Keyboard', price: 3500 },
  { name: 'Wireless Mouse', price: 1200 },
  { name: 'USB-C Dock', price: 4500 },
  { name: 'Office Chair', price: 8500 },
  { name: 'Webcam HD', price: 2800 },
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    await Promise.all([
      Payment.deleteMany({}),
      Order.deleteMany({}),
      Customer.deleteMany({}),
    ]);

    const customersData = [];
    for (let i = 1; i <= 25; i++) {
      const fName = firstNames[i % firstNames.length];
      const lName = lastNames[i % lastNames.length];
      customersData.push({
        customerId: `CUST-${1000 + i}`,
        fullName: `${fName} ${lName}`,
        email: `${fName.toLowerCase()}.${lName.toLowerCase()}${i}@example.com`,
        mobile: `98${String(10000000 + i * 12345).slice(0, 8)}`,
        city: cities[i % cities.length],
        status: i % 6 === 0 ? 'Inactive' : 'Active',
      });
    }
    const customers = await Customer.insertMany(customersData);
    console.log(`Inserted ${customers.length} customers`);

    let payCounter = 1;
    for (let i = 1; i <= 50; i++) {
      const customer = customers[i % customers.length];
      const itemCount = (i % 3) + 1;
      const items = [];

      for (let j = 0; j < itemCount; j++) {
        const prod = products[(i + j) % products.length];
        const qty = ((i + j) % 3) + 1;
        items.push({
          productName: prod.name,
          quantity: qty,
          unitPrice: prod.price,
          lineTotal: round2(qty * prod.price),
        });
      }

      const subtotal = round2(items.reduce((sum, item) => sum + item.lineTotal, 0));
      const discountPercent = i % 2 === 0 ? 10 : 5;
      const discountAmount = round2((subtotal * discountPercent) / 100);
      const discountedSubtotal = round2(subtotal - discountAmount);
      const gstPercent = 18;
      const gstAmount = round2((discountedSubtotal * gstPercent) / 100);
      const grandTotal = round2(discountedSubtotal + gstAmount);

      const orderDate = new Date();
      orderDate.setDate(orderDate.getDate() - (i * 3));

      let amountPaid = 0;
      let paymentStatus = 'Unpaid';

      if (i % 3 === 0) {
        amountPaid = grandTotal;
        paymentStatus = 'Paid';
      } else if (i % 3 === 1) {
        amountPaid = round2(grandTotal * 0.5);
        paymentStatus = 'Partially Paid';
      }

      const order = await Order.create({
        orderRef: `ORD-2026-${String(i).padStart(4, '0')}`,
        customer: customer._id,
        items,
        subtotal,
        discountPercent,
        discountAmount,
        gstPercent,
        gstAmount,
        grandTotal,
        amountPaid,
        outstandingAmount: round2(grandTotal - amountPaid),
        paymentStatus,
        createdAt: orderDate,
        updatedAt: orderDate,
      });

      if (amountPaid > 0) {
        await Payment.create({
          order: order._id,
          customer: customer._id,
          transactionRef: `TXN-2026-${String(payCounter++).padStart(5, '0')}`,
          amount: amountPaid,
          paymentDate: orderDate,
        });
      }
    }

    console.log('Inserted 50 orders and linked payments');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seedDatabase();
