import React, { useEffect, useState } from 'react';
import { api } from '../api';

const emptyForm = { fullName: '', email: '', mobile: '', city: '', status: 'Active' };

export default function CustomerManagement() {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const fetchCustomers = async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/customers', {
        params: { search, status: statusFilter, page, limit: 10 },
      });
      setCustomers(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1);
  }, [search, statusFilter]);

  const validateForm = () => {
    if (!form.fullName.trim() || !form.city.trim()) return 'Name and city are required.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Enter a valid email address.';
    if (!/^[0-9]{10}$/.test(form.mobile)) return 'Mobile number must be exactly 10 digits.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    const validationErr = validateForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, form);
        setMessage('Customer updated successfully.');
      } else {
        await api.post('/customers', form);
        setMessage('Customer created successfully.');
      }
      setForm(emptyForm);
      setEditingId(null);
      fetchCustomers(pagination.page);
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed');
    }
  };

  const handleEdit = (c) => {
    setEditingId(c._id);
    setForm({
      fullName: c.fullName,
      email: c.email,
      mobile: c.mobile,
      city: c.city,
      status: c.status,
    });
    setError('');
    setMessage('');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this customer?')) return;
    setError('');
    setMessage('');
    try {
      await api.delete(`/customers/${id}`);
      setMessage('Customer deleted.');
      fetchCustomers(pagination.page);
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      <div className="card">
        <h2 style={{ marginBottom: '0.85rem', fontSize: '1.05rem' }}>
          {editingId ? 'Edit Customer' : 'Add New Customer'}
        </h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name *</label>
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Aarav Sharma"
                required
              />
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="aarav@example.com"
                required
              />
            </div>
            <div className="form-group">
              <label>Mobile (10 digits) *</label>
              <input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="9876543210"
                required
              />
            </div>
            <div className="form-group">
              <label>City *</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Pune"
                required
              />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-primary">
              {editingId ? 'Update Customer' : 'Create Customer'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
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
          <div className="filters">
            <input
              placeholder="Search name, email or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ minWidth: '240px' }}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Total: {pagination.total} customers
          </span>
        </div>

        {loading ? (
          <p>Loading customers...</p>
        ) : customers.length === 0 ? (
          <p>No customers found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>City</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c._id}>
                    <td>{c.customerId}</td>
                    <td>{c.fullName}</td>
                    <td>{c.email}</td>
                    <td>{c.mobile}</td>
                    <td>{c.city}</td>
                    <td>
                      <span className={`badge ${c.status === 'Active' ? 'badge-active' : 'badge-inactive'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-secondary btn-sm" onClick={() => handleEdit(c)}>
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c._id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <button
            className="btn btn-secondary btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => fetchCustomers(pagination.page - 1)}
          >
            Previous
          </button>
          <span style={{ fontSize: '0.88rem' }}>
            Page {pagination.page} of {pagination.totalPages || 1}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => fetchCustomers(pagination.page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
