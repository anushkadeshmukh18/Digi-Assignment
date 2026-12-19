const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const Order = require('../models/Order');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/customers?search=&status=&page=1&limit=10
router.get('/', async (req, res) => {
  try {
    const { search = '', status = '', page = 1, limit = 10 } = req.query;
    const query = {};

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ fullName: regex }, { email: regex }, { mobile: regex }];
    }

    if (status === 'Active' || status === 'Inactive') {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [customers, total] = await Promise.all([
      Customer.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limitNum),
      Customer.countDocuments(query),
    ]);

    res.json({
      data: customers,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch customers', error: err.message });
  }
});

// POST /api/customers
router.post('/', async (req, res) => {
  try {
    const { fullName, email, mobile, city, status } = req.body;

    const cleanName = fullName?.trim();
    const cleanEmail = email?.toLowerCase().trim();
    const cleanMobile = mobile?.trim();
    const cleanCity = city?.trim();

    if (!cleanName || !cleanEmail || !cleanMobile || !cleanCity) {
      return res.status(400).json({ message: 'All required fields must be filled' });
    }

    const existing = await Customer.findOne({
      $or: [{ email: cleanEmail }, { mobile: cleanMobile }],
    });

    if (existing) {
      return res.status(409).json({
        message: existing.email === cleanEmail
          ? 'Email address already exists'
          : 'Mobile number already exists',
      });
    }

    // Find the highest existing customerId number to avoid collisions
    const existingIds = await Customer.find({}, 'customerId').lean();
    let maxNum = 1000;
    for (const c of existingIds) {
      const num = parseInt((c.customerId || '').split('-')[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }

    const customer = await Customer.create({
      customerId: `CUST-${maxNum + 1}`,
      fullName: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      city: cleanCity,
      status: status || 'Active',
    });

    res.status(201).json(customer);
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || 'field';
      return res.status(409).json({ message: `Duplicate ${field} value` });
    }
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/customers/:id
router.put('/:id', async (req, res) => {
  try {
    const { fullName, email, mobile, city, status } = req.body;
    const updateData = {};

    if (fullName !== undefined) updateData.fullName = fullName.trim();
    if (email !== undefined) updateData.email = email.toLowerCase().trim();
    if (mobile !== undefined) updateData.mobile = mobile.trim();
    if (city !== undefined) updateData.city = city.trim();
    if (status !== undefined) updateData.status = status;

    const orConditions = [];
    if (updateData.email) orConditions.push({ email: updateData.email });
    if (updateData.mobile) orConditions.push({ mobile: updateData.mobile });

    if (orConditions.length > 0) {
      const duplicate = await Customer.findOne({
        _id: { $ne: req.params.id },
        $or: orConditions,
      });

      if (duplicate) {
        return res.status(409).json({
          message: duplicate.email === updateData.email
            ? 'Email address already in use by another customer'
            : 'Mobile number already in use by another customer',
        });
      }
    }

    const updated = await Customer.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json(updated);
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || 'field';
      return res.status(409).json({ message: `Duplicate ${field} value` });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/customers/:id
router.delete('/:id', async (req, res) => {
  try {
    const orderExists = await Order.exists({ customer: req.params.id });
    if (orderExists) {
      return res.status(400).json({
        message: 'Cannot delete customer because they have existing orders',
      });
    }

    const deleted = await Customer.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json({ message: 'Customer deleted successfully' });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;