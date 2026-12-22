import React, { useEffect, useState } from 'react';
import { api } from '../api';

const blankItem = { productName: '', quantity: 1, unitPrice: 0 };
const ORDER_PAGE_SIZE = 10;

export default function OrderManagement() {
  const [orders, setOrders] = useState([]);
  const [orderPage, setOrderPage] = useState(1);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Order form state
  const [customerId, setCustomerId] = useState('');
  const [items, setItems] = useState([{ ...blankItem }]);
  const [discountPercent, setDiscountPercent] = useState(10);
  const [gstPercent, setGstPercent] = useState(18);
  const [editingOrderId, setEditingOrderId] = useState(null);

  // Payment modal state
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [savingPayment, setSavingPayment] = useState(false);
  const [payForm, setPayForm] = useState({
    transactionRef: '',
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
  });
  const filteredOrders = paymentStatusFilter
    ? orders.filter((order) => order.paymentStatus === paymentStatusFilter)
    : orders;
  const orderPageCount = Math.max(1, Math.ceil(filteredOrders.length / ORDER_PAGE_SIZE));
  const visibleOrders = filteredOrders.slice((orderPage - 1) * ORDER_PAGE_SIZE, orderPage * ORDER_PAGE_SIZE);
  const firstOrderOnPage = filteredOrders.length === 0 ? 0 : (orderPage - 1) * ORDER_PAGE_SIZE + 1;
  const lastOrderOnPage = Math.min(orderPage * ORDER_PAGE_SIZE, filteredOrders.length);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordRes, custRes] = await Promise.all([
        api.get('/orders'),
        api.get('/customers', { params: { limit: 100 } }),
      ]);
      setOrders(ordRes.data);
      setOrderPage(1);
      setCustomers(custRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateItem = (idx, field, value) => {
    const next = [...items];
    next[idx][field] = value;
    setItems(next);
  };

  const addItemRow = () => setItems([...items, { ...blankItem }]);
  const removeItemRow = (idx) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  // Preview calculation (authoritative calculation is always done on backend)
  const previewSubtotal = items.reduce(
    (sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0),
    0
  );
  const previewDiscount = (previewSubtotal * (Number(discountPercent) || 0)) / 100;
  const previewGst = ((previewSubtotal - previewDiscount) * (Number(gstPercent) || 0)) / 100;
  const previewGrandTotal = previewSubtotal - previewDiscount + previewGst;

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      if (editingOrderId) {
        await api.put(`/orders/${editingOrderId}`, {
          items,
          discountPercent: Number(discountPercent),
          gstPercent: Number(gstPercent),
        });
        setMessage('Order updated successfully.');
      } else {
        await api.post('/orders', {
          customerId,
          items,
          discountPercent: Number(discountPercent),
          gstPercent: Number(gstPercent),
        });
        setMessage('Order created successfully.');
      }
      setEditingOrderId(null);
      setCustomerId('');
      setItems([{ ...blankItem }]);
      setDiscountPercent(10);
      setGstPercent(18);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Order save failed');
    }
  };

  const handleEditOrder = (ord) => {
    setEditingOrderId(ord._id);
    setCustomerId(ord.customer?._id || '');
    setItems(
      ord.items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      }))
    );
    setDiscountPercent(ord.discountPercent);
    setGstPercent(ord.gstPercent);
    setError('');
    setMessage('');
  };

  const handleDeleteOrder = async (id) => {
    if (!window.confirm('Delete this order?')) return;
    setError('');
    setMessage('');
    try {
      await api.delete(`/orders/${id}`);
      setMessage('Order deleted.');
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete order');
    }
  };

  const openPaymentModal = async (orderId) => {
    setError('');
    try {
      const res = await api.get(`/orders/${orderId}`);
      setSelectedOrder(res.data.order);
      setPaymentHistory(res.data.payments);
      setPayForm({
        transactionRef: `TXN-${Date.now().toString().slice(-6)}`,
        amount: res.data.order.outstandingAmount,
        paymentDate: new Date().toISOString().slice(0, 10),
      });
    } catch (err) {
      setError('Failed to load order details');
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (savingPayment) return;
    setSavingPayment(true);
    setError('');
    setMessage('');
    try {
      await api.post(`/orders/${selectedOrder._id}/payments`, {
        transactionRef: payForm.transactionRef,
        amount: Number(payForm.amount),
        paymentDate: payForm.paymentDate,
      });
      setMessage('Payment recorded successfully.');
      await openPaymentModal(selectedOrder._id);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed');
    } finally {
      setSavingPayment(false);
    }
  };

  const statusBadge = (status) => {
    if (status === 'Paid') return 'badge badge-paid';
    if (status === 'Partially Paid') return 'badge badge-partial';
    return 'badge badge-unpaid';
  };

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      <div className="card">
        <h2 style={{ marginBottom: '0.85rem', fontSize: '1.05rem' }}>
          {editingOrderId ? 'Edit Order' : 'Create New Order'}
        </h2>
        <form onSubmit={handleOrderSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Customer *</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                disabled={Boolean(editingOrderId)}
                required
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.customerId} - {c.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>GST (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginBottom: '0.75rem' }}>
            <strong style={{ fontSize: '0.9rem' }}>Line Items</strong>
            {items.map((item, idx) => (
              <div className="form-grid" key={idx} style={{ marginTop: '0.5rem' }}>
                <input
                  placeholder="Product name"
                  value={item.productName}
                  onChange={(e) => updateItem(idx, 'productName', e.target.value)}
                  required
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                  required
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit price (INR)"
                  value={item.unitPrice}
                  onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => removeItemRow(idx)}
                  disabled={items.length === 1}
                >
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addItemRow}>
              + Add Item
            </button>
          </div>

          <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.9rem' }}>
            Subtotal: <strong>₹{previewSubtotal.toFixed(2)}</strong> | Discount: <strong>-₹{previewDiscount.toFixed(2)}</strong> | GST: <strong>+₹{previewGst.toFixed(2)}</strong> | Estimated Grand Total: <strong>₹{previewGrandTotal.toFixed(2)}</strong>
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-primary">
              {editingOrderId ? 'Update Order' : 'Create Order'}
            </button>
            {editingOrderId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingOrderId(null);
                  setItems([{ ...blankItem }]);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="toolbar">
          <h2 style={{ marginBottom: 0, fontSize: '1.05rem' }}>Order History</h2>
          <div className="filters">
            <select
              aria-label="Filter orders by payment status"
              value={paymentStatusFilter}
              onChange={(e) => {
                setPaymentStatusFilter(e.target.value);
                setOrderPage(1);
              }}
            >
              <option value="">All payment statuses</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partially Paid">Partially Paid</option>
            </select>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              {filteredOrders.length} of {orders.length} orders
            </span>
          </div>
        </div>
        {loading ? (
          <p>Loading orders...</p>
        ) : orders.length === 0 ? (
          <p>No orders found.</p>
        ) : filteredOrders.length === 0 ? (
          <p>No orders match this payment status.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order Ref</th>
                    <th>Customer</th>
                    <th>Grand Total</th>
                    <th>Paid</th>
                    <th>Outstanding</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((ord) => (
                    <tr key={ord._id}>
                      <td>{ord.orderRef}</td>
                      <td>{ord.customer?.fullName || 'N/A'}</td>
                      <td>₹{ord.grandTotal.toFixed(2)}</td>
                      <td>₹{ord.amountPaid.toFixed(2)}</td>
                      <td>₹{ord.outstandingAmount.toFixed(2)}</td>
                      <td><span className={statusBadge(ord.paymentStatus)}>{ord.paymentStatus}</span></td>
                      <td>
                        <div className="actions">
                          <button className="btn btn-success btn-sm" onClick={() => openPaymentModal(ord._id)}>
                            Payments
                          </button>
                          <button className="btn btn-secondary btn-sm" onClick={() => handleEditOrder(ord)}>
                            Edit
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDeleteOrder(ord._id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>Showing {firstOrderOnPage}–{lastOrderOnPage} of {filteredOrders.length} orders</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={orderPage <= 1}
                onClick={() => setOrderPage((page) => Math.max(1, page - 1))}
              >
                Previous
              </button>
              <span>Page {orderPage} of {orderPageCount}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={orderPage >= orderPageCount}
                onClick={() => setOrderPage((page) => Math.min(orderPageCount, page + 1))}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>

      {selectedOrder && (
        <div className="modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="toolbar">
              <h3>Payments for {selectedOrder.orderRef}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
            </div>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
              Grand Total: <strong>₹{selectedOrder.grandTotal.toFixed(2)}</strong> | Paid: <strong>₹{selectedOrder.amountPaid.toFixed(2)}</strong> | Outstanding: <strong>₹{selectedOrder.outstandingAmount.toFixed(2)}</strong>
            </p>

            {selectedOrder.outstandingAmount > 0 && (
              <form onSubmit={handleRecordPayment} style={{ marginBottom: '1.25rem' }}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Transaction Ref *</label>
                    <input
                      value={payForm.transactionRef}
                      onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Amount (INR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={selectedOrder.outstandingAmount}
                      value={payForm.amount}
                      onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Payment Date *</label>
                    <input
                      type="date"
                      value={payForm.paymentDate}
                      onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-success" disabled={savingPayment}>
                  {savingPayment ? 'Recording...' : 'Record Payment'}
                </button>
              </form>
            )}

            <h4 style={{ marginBottom: '0.5rem' }}>Payment History</h4>
            {paymentHistory.length === 0 ? (
              <p style={{ fontSize: '0.9rem', color: '#64748b' }}>No payments recorded yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Transaction Ref</th>
                      <th>Date</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentHistory.map((p) => (
                      <tr key={p._id}>
                        <td>{p.transactionRef}</td>
                        <td>{new Date(p.paymentDate).toLocaleDateString()}</td>
                        <td>₹{p.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
