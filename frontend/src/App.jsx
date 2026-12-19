import React, { useState } from 'react';
import CustomerManagement from './components/CustomerManagement';
import OrderManagement from './components/OrderManagement';
import ReportsAnalytics from './components/ReportsAnalytics';

export default function App() {
  const [activeTab, setActiveTab] = useState('customers');

  return (
    <div>
      <nav className="navbar">
        <h1>Order &amp; Payment Management</h1>
        <div className="nav-tabs">
          <button
            className={activeTab === 'customers' ? 'active' : ''}
            onClick={() => setActiveTab('customers')}
          >
            Customers
          </button>
          <button
            className={activeTab === 'orders' ? 'active' : ''}
            onClick={() => setActiveTab('orders')}
          >
            Orders &amp; Payments
          </button>
          <button
            className={activeTab === 'reports' ? 'active' : ''}
            onClick={() => setActiveTab('reports')}
          >
            Reports &amp; Analytics
          </button>
        </div>
      </nav>

      <main className="container">
        {activeTab === 'customers' && <CustomerManagement />}
        {activeTab === 'orders' && <OrderManagement />}
        {activeTab === 'reports' && <ReportsAnalytics />}
      </main>
    </div>
  );
}
