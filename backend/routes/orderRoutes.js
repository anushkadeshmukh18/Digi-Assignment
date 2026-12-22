const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Customer = require('../models/Customer');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function parsePercent(value, fallback, label) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid ${label}`);
  }
  return Math.max(0, Math.min(100, num));
}

function calculateOrderTotals(items, discountPercent = 0, gstPercent = 18) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('At least one product item is required');
  }

  const processedItems = items.map((item) => {
    const name = typeof item.productName === 'string' ? item.productName.trim() : '';
    const qty = Number(item.quantity);
    const price = Number(item.unitPrice);

    if (!name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      throw new Error('Invalid product item details');
    }

    return {
      productName: name,
      quantity: qty,
      unitPrice: round2(price),
      lineTotal: round2(qty * price),
    };
  });

  const subtotal = round2(processedItems.reduce((sum, i) => sum + i.lineTotal, 0));
  const discPct = parsePercent(discountPercent, 0, 'discount percentage');
  const gstPct = parsePercent(gstPercent, 18, 'GST percentage');

  const discountAmount = round2((subtotal * discPct) / 100);
  const discountedSubtotal = round2(subtotal - discountAmount);
  const gstAmount = round2((discountedSubtotal * gstPct) / 100);
  const grandTotal = round2(discountedSubtotal + gstAmount);

  return {
    items: processedItems,
    subtotal,
    discountPercent: discPct,
    discountAmount,
    gstPercent: gstPct,
    gstAmount,
    grandTotal,
  };
}

function isReplicaSetRequiredError(err) {
  return err.code === 20 || /Transaction numbers are only allowed on a replica set member or mongos/i.test(err.message || '');
}

async function recordPaymentWithoutTransaction({ orderId, ref, payAmount, parsedDate }) {
  const existingPayment = await Payment.findOne({ transactionRef: ref });
  if (existingPayment) {
    const err = new Error('Duplicate transaction reference');
    err.statusCode = 409;
    throw err;
  }

  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      outstandingAmount: { $gte: payAmount },
    },
    [
      {
        $set: {
          amountPaid: { $round: [{ $add: ['$amountPaid', payAmount] }, 2] },
          outstandingAmount: { $round: [{ $subtract: ['$outstandingAmount', payAmount] }, 2] },
        },
      },
      {
        $set: {
          paymentStatus: {
            $cond: [{ $lte: ['$outstandingAmount', 0] }, 'Paid', 'Partially Paid'],
          },
        },
      },
    ],
    { new: true, updatePipeline: true }
  );

  if (!updatedOrder) {
    const orderCheck = await Order.findById(orderId);
    if (!orderCheck) {
      const err = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }
    const err = new Error(`Overpayment rejected. Outstanding balance is ₹${orderCheck.outstandingAmount}`);
    err.statusCode = 400;
    throw err;
  }

  try {
    const payment = await Payment.create({
      order: updatedOrder._id,
      customer: updatedOrder.customer,
      transactionRef: ref,
      amount: payAmount,
      paymentDate: parsedDate,
    });
    return { order: updatedOrder, payment };
  } catch (err) {
    // The order update is atomic. If the separate payment insert fails (for
    // example, a duplicate reference raced this request), undo that update.
    try {
      await Order.updateOne(
        { _id: orderId, amountPaid: { $gte: payAmount } },
        [
          {
            $set: {
              amountPaid: { $round: [{ $subtract: ['$amountPaid', payAmount] }, 2] },
              outstandingAmount: { $round: [{ $add: ['$outstandingAmount', payAmount] }, 2] },
            },
          },
          {
            $set: {
              paymentStatus: {
                $cond: [{ $gt: ['$amountPaid', 0] }, 'Partially Paid', 'Unpaid'],
              },
            },
          },
        ],
        { updatePipeline: true }
      );
    } catch (rollbackError) {
      err.rollbackError = rollbackError;
    }
    throw err;
  }
}

router.get('/', async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('customer', 'customerId fullName email mobile')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders', error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }

    const order = await Order.findById(req.params.id).populate(
      'customer',
      'customerId fullName email mobile'
    );
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const payments = await Payment.find({ order: order._id }).sort({ paymentDate: -1 });
    res.json({ order, payments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { customerId, items, discountPercent, gstPercent } = req.body;

    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ message: 'Selected customer does not exist' });
    }

    const totals = calculateOrderTotals(items, discountPercent, gstPercent);
    const rand = Math.floor(100 + Math.random() * 900);
    const orderRef = `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}-${rand}`;

    const order = await Order.create({
      orderRef,
      customer: customer._id,
      ...totals,
      amountPaid: 0,
      outstandingAmount: totals.grandTotal,
      paymentStatus: 'Unpaid',
    });

    const populated = await order.populate('customer', 'customerId fullName email mobile');
    res.status(201).json(populated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Duplicate order reference, please retry' });
    }
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }

    const { items, discountPercent, gstPercent } = req.body;
    const totals = calculateOrderTotals(items, discountPercent, gstPercent);

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        amountPaid: { $lte: totals.grandTotal },
      },
      [
        {
          $set: {
            items: { $literal: totals.items },
            subtotal: totals.subtotal,
            discountPercent: totals.discountPercent,
            discountAmount: totals.discountAmount,
            gstPercent: totals.gstPercent,
            gstAmount: totals.gstAmount,
            grandTotal: totals.grandTotal,
            outstandingAmount: {
              $round: [{ $subtract: [totals.grandTotal, '$amountPaid'] }, 2],
            },
          },
        },
        {
          $set: {
            paymentStatus: {
              $cond: [
                { $and: [{ $gt: ['$amountPaid', 0] }, { $lte: ['$outstandingAmount', 0] }] },
                'Paid',
                {
                  $cond: [{ $gt: ['$amountPaid', 0] }, 'Partially Paid', 'Unpaid'],
                },
              ],
            },
          },
        },
      ],
      { new: true, updatePipeline: true }
    ).populate('customer', 'customerId fullName email mobile');

    if (!updatedOrder) {
      const existingOrder = await Order.findById(req.params.id);
      if (!existingOrder) return res.status(404).json({ message: 'Order not found' });
      return res.status(400).json({
        message: `Order total (₹${totals.grandTotal}) cannot be less than amount already paid (₹${existingOrder.amountPaid})`,
      });
    }

    res.json(updatedOrder);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }

    const hasPayments = await Payment.exists({ order: req.params.id });
    if (hasPayments) {
      return res.status(400).json({ message: 'Orders with recorded payments cannot be deleted' });
    }

    const deleted = await Order.findOneAndDelete({
      _id: req.params.id,
      amountPaid: { $lte: 0 },
    });

    if (!deleted) {
      const existingOrder = await Order.findById(req.params.id);
      if (!existingOrder) return res.status(404).json({ message: 'Order not found' });
      return res.status(400).json({ message: 'Orders with recorded payments cannot be deleted' });
    }

    res.json({ message: 'Order deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/:id/payments', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid order ID' });
  }

  const { transactionRef, amount, paymentDate } = req.body;
  const ref = typeof transactionRef === 'string' ? transactionRef.trim() : '';
  const payAmount = round2(amount);

  if (!ref) {
    return res.status(400).json({ message: 'Unique transaction reference is required' });
  }
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    return res.status(400).json({ message: 'Payment amount must be greater than zero' });
  }

  const parsedDate = paymentDate ? new Date(paymentDate) : new Date();
  if (Number.isNaN(parsedDate.getTime())) {
    return res.status(400).json({ message: 'Invalid payment date' });
  }

  const session = await mongoose.startSession();
  let result;
  let transactionError;

  try {
    await session.withTransaction(async () => {
      const dupPayment = await Payment.findOne({ transactionRef: ref }).session(session);
      if (dupPayment) {
        const err = new Error('Duplicate transaction reference');
        err.statusCode = 409;
        throw err;
      }

      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: req.params.id,
          outstandingAmount: { $gte: payAmount },
        },
        [
          {
            $set: {
              amountPaid: { $round: [{ $add: ['$amountPaid', payAmount] }, 2] },
              outstandingAmount: { $round: [{ $subtract: ['$outstandingAmount', payAmount] }, 2] },
            },
          },
          {
            $set: {
              paymentStatus: {
                $cond: [
                  { $lte: ['$outstandingAmount', 0] },
                  'Paid',
                  'Partially Paid',
                ],
              },
            },
          },
        ],
        { new: true, session, updatePipeline: true }
      );

      if (!updatedOrder) {
        const orderCheck = await Order.findById(req.params.id).session(session);
        if (!orderCheck) {
          const err = new Error('Order not found');
          err.statusCode = 404;
          throw err;
        }
        const err = new Error(
          `Overpayment rejected. Outstanding balance is ₹${orderCheck.outstandingAmount}`
        );
        err.statusCode = 400;
        throw err;
      }

      const [payment] = await Payment.create(
        [
          {
            order: updatedOrder._id,
            customer: updatedOrder.customer,
            transactionRef: ref,
            amount: payAmount,
            paymentDate: parsedDate,
          },
        ],
        { session }
      );

      result = { order: updatedOrder, payment };
    });
  } catch (err) {
    transactionError = err;
  } finally {
    await session.endSession();
  }

  if (transactionError && isReplicaSetRequiredError(transactionError)) {
    try {
      result = await recordPaymentWithoutTransaction({
        orderId: req.params.id,
        ref,
        payAmount,
        parsedDate,
      });
      return res.status(201).json(result);
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ message: 'Duplicate transaction reference' });
      }
      return res.status(err.statusCode || 400).json({
        message: err.rollbackError
          ? 'Payment could not be saved and the order balance could not be rolled back. Check the database before retrying.'
          : err.message,
      });
    }
  }

  if (transactionError) {
    if (transactionError.code === 11000) {
      return res.status(409).json({ message: 'Duplicate transaction reference' });
    }
    return res.status(transactionError.statusCode || 400).json({ message: transactionError.message });
  }

  return res.status(201).json(result);
});

module.exports = router;
