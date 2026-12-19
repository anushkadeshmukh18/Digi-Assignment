const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

function buildDateFilter(startDate, endDate, fieldName) {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [fieldName]: range };
}

router.get('/summary', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orderMatch = buildDateFilter(startDate, endDate, 'createdAt');
    const paymentMatch = buildDateFilter(startDate, endDate, 'paymentDate');

    const [totalCustomers, orderStats, paymentStats, customerWise, monthlySales, monthlyCollections] =
      await Promise.all([
        Customer.countDocuments(),
        Order.aggregate([
          { $match: orderMatch },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalSales: { $sum: '$grandTotal' },
              totalOutstanding: { $sum: '$outstandingAmount' },
            },
          },
        ]),
        Payment.aggregate([
          { $match: paymentMatch },
          {
            $group: {
              _id: null,
              paymentsReceived: { $sum: '$amount' },
            },
          },
        ]),
        Order.aggregate([
          { $match: orderMatch },
          {
            $group: {
              _id: '$customer',
              orderCount: { $sum: 1 },
              totalBilled: { $sum: '$grandTotal' },
              totalPaid: { $sum: '$amountPaid' },
              outstanding: { $sum: '$outstandingAmount' },
            },
          },
          {
            $lookup: {
              from: 'customers',
              localField: '_id',
              foreignField: '_id',
              as: 'customerInfo',
            },
          },
          { $unwind: '$customerInfo' },
          {
            $project: {
              _id: 0,
              customerId: '$customerInfo.customerId',
              fullName: '$customerInfo.fullName',
              email: '$customerInfo.email',
              city: '$customerInfo.city',
              orderCount: 1,
              totalBilled: { $round: ['$totalBilled', 2] },
              totalPaid: { $round: ['$totalPaid', 2] },
              outstanding: { $round: ['$outstanding', 2] },
            },
          },
          { $sort: { outstanding: -1 } },
        ]),
        Order.aggregate([
          { $match: orderMatch },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
              sales: { $sum: '$grandTotal' },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Payment.aggregate([
          { $match: paymentMatch },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
              collections: { $sum: '$amount' },
            },
          },
          { $sort: { _id: 1 } },
        ]),
      ]);

    const monthMap = {};
    monthlySales.forEach((m) => {
      monthMap[m._id] = { month: m._id, sales: Number(m.sales.toFixed(2)), collections: 0 };
    });
    monthlyCollections.forEach((m) => {
      if (!monthMap[m._id]) monthMap[m._id] = { month: m._id, sales: 0, collections: 0 };
      monthMap[m._id].collections = Number(m.collections.toFixed(2));
    });

    const monthlyChart = Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month));

    res.json({
      dateBasis: 'Order totals filtered by order createdAt; payment collections filtered by paymentDate.',
      kpis: {
        totalCustomers,
        totalOrders: orderStats[0]?.totalOrders || 0,
        totalSales: Number((orderStats[0]?.totalSales || 0).toFixed(2)),
        paymentsReceived: Number((paymentStats[0]?.paymentsReceived || 0).toFixed(2)),
        totalOutstanding: Number((orderStats[0]?.totalOutstanding || 0).toFixed(2)),
      },
      customerWise,
      monthlyChart,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate reports', error: err.message });
  }
});

router.get('/export-csv', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orderMatch = buildDateFilter(startDate, endDate, 'createdAt');

    const rows = await Order.aggregate([
      { $match: orderMatch },
      {
        $group: {
          _id: '$customer',
          orderCount: { $sum: 1 },
          totalBilled: { $sum: '$grandTotal' },
          totalPaid: { $sum: '$amountPaid' },
          outstanding: { $sum: '$outstandingAmount' },
        },
      },
      {
        $lookup: {
          from: 'customers',
          localField: '_id',
          foreignField: '_id',
          as: 'customerInfo',
        },
      },
      { $unwind: '$customerInfo' },
      { $sort: { outstanding: -1 } },
    ]);

    const header = 'Customer ID,Full Name,Email,City,Orders,Total Billed (INR),Total Paid (INR),Outstanding (INR)\n';
    const csvLines = rows.map((r) => {
      const c = r.customerInfo;
      return `"${c.customerId}","${c.fullName}","${c.email}","${c.city}",${r.orderCount},${r.totalBilled.toFixed(2)},${r.totalPaid.toFixed(2)},${r.outstanding.toFixed(2)}`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="customer-outstanding-report.csv"');
    res.send(header + csvLines.join('\n'));
  } catch (err) {
    res.status(500).json({ message: 'CSV export failed', error: err.message });
  }
});

module.exports = router;
