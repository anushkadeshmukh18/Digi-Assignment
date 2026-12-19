import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { api, API_BASE } from '../api';

export default function ReportsAnalytics() {
  const [data, setData] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/summary', {
        params: { startDate: startDate || undefined, endDate: endDate || undefined },
      });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleExportCsv = () => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    window.open(`${API_BASE}/reports/export-csv?${params.toString()}`, '_blank');
  };

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="filters">
            <label style={{ fontSize: '0.85rem' }}>From:</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <label style={{ fontSize: '0.85rem' }}>To:</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <button className="btn btn-primary btn-sm" onClick={fetchReport}>
              Apply Filter
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Reset
            </button>
          </div>
          <button className="btn btn-success btn-sm" onClick={handleExportCsv}>
            Export CSV
          </button>
        </div>
        {data?.dateBasis && (
          <p style={{ fontSize: '0.8rem', color: '#64748b' }}>{data.dateBasis}</p>
        )}
      </div>

      {loading || !data ? (
        <p>Loading analytics...</p>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="label">Total Customers</div>
              <div className="value">{data.kpis.totalCustomers}</div>
            </div>
            <div className="kpi-card">
              <div className="label">Total Orders</div>
              <div className="value">{data.kpis.totalOrders}</div>
            </div>
            <div className="kpi-card">
              <div className="label">Total Sales</div>
              <div className="value">₹{data.kpis.totalSales.toLocaleString('en-IN')}</div>
            </div>
            <div className="kpi-card">
              <div className="label">Payments Received</div>
              <div className="value">₹{data.kpis.paymentsReceived.toLocaleString('en-IN')}</div>
            </div>
            <div className="kpi-card">
              <div className="label">Total Outstanding</div>
              <div className="value">₹{data.kpis.totalOutstanding.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ marginBottom: '1rem', fontSize: '1.05rem' }}>
              Monthly Sales vs Collections
            </h2>
            {data.monthlyChart.length === 0 ? (
              <p>No chart data for the selected range.</p>
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={data.monthlyChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="sales" name="Sales (INR)" fill="#2563eb" />
                    <Bar dataKey="collections" name="Collections (INR)" fill="#16a34a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginBottom: '0.85rem', fontSize: '1.05rem' }}>
              Customer-wise Outstanding Report
            </h2>
            {data.customerWise.length === 0 ? (
              <p>No customer billing records found.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Customer ID</th>
                      <th>Name</th>
                      <th>City</th>
                      <th>Orders</th>
                      <th>Total Billed</th>
                      <th>Total Paid</th>
                      <th>Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.customerWise.map((row) => (
                      <tr key={row.customerId}>
                        <td>{row.customerId}</td>
                        <td>{row.fullName}</td>
                        <td>{row.city}</td>
                        <td>{row.orderCount}</td>
                        <td>₹{row.totalBilled.toFixed(2)}</td>
                        <td>₹{row.totalPaid.toFixed(2)}</td>
                        <td><strong>₹{row.outstanding.toFixed(2)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
