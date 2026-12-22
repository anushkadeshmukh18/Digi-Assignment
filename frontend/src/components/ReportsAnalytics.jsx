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
  const pageSize = 10;
  const [data, setData] = useState(null);
  const [reportPage, setReportPage] = useState(1);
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
      setReportPage(1);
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

  const outstandingChart = data?.customerWise
    ? [...data.customerWise]
        .filter((row) => Number(row.outstanding) > 0)
        .sort((a, b) => Number(b.outstanding) - Number(a.outstanding))
        .slice(0, 8)
    : [];
  const customerRows = data?.customerWise || [];
  const totalPages = Math.max(1, Math.ceil(customerRows.length / pageSize));
  const visibleCustomerRows = customerRows.slice((reportPage - 1) * pageSize, reportPage * pageSize);
  const firstVisibleRow = customerRows.length === 0 ? 0 : (reportPage - 1) * pageSize + 1;
  const lastVisibleRow = Math.min(reportPage * pageSize, customerRows.length);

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

          <div className="chart-grid">
            <section className="chart-card">
              <h2>Monthly sales and collections</h2>
              {data.monthlyChart.length === 0 ? (
                <p>No chart data for the selected range.</p>
              ) : (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.monthlyChart} margin={{ top: 8, right: 8, bottom: 0, left: -15 }}>
                      <CartesianGrid stroke="#e5eae8" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#cfd8d5' }} tick={{ fill: '#657274', fontSize: 10 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#657274', fontSize: 10 }} />
                      <Tooltip formatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />
                      <Legend />
                      <Bar dataKey="sales" name="Sales (INR)" fill="#397d72" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="collections" name="Collections (INR)" fill="#9bb8a9" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="chart-card">
              <h2>Largest outstanding balances</h2>
              {outstandingChart.length === 0 ? (
                <p>No outstanding balances for the selected range.</p>
              ) : (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={outstandingChart} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 2 }}>
                      <CartesianGrid stroke="#e5eae8" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tickLine={false} axisLine={{ stroke: '#cfd8d5' }} tick={{ fill: '#657274', fontSize: 10 }} />
                      <YAxis type="category" dataKey="fullName" width={105} tickLine={false} axisLine={false} tick={{ fill: '#536164', fontSize: 10 }} />
                      <Tooltip formatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />
                      <Bar dataKey="outstanding" name="Outstanding (INR)" fill="#c39149" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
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
                    {visibleCustomerRows.map((row) => (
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
            {customerRows.length > 0 && (
              <div className="pagination report-pagination">
                <span>Showing {firstVisibleRow}–{lastVisibleRow} of {customerRows.length} customers</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={reportPage <= 1}
                  onClick={() => setReportPage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </button>
                <span>Page {reportPage} of {totalPages}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={reportPage >= totalPages}
                  onClick={() => setReportPage((page) => Math.min(totalPages, page + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
