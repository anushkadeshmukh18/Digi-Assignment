import React, { useState } from 'react';
import CustomerManagement from './components/CustomerManagement';
import OrderManagement from './components/OrderManagement';
import ReportsAnalytics from './components/ReportsAnalytics';

export default function App() {
  const [activeTab, setActiveTab] = useState('customers');
  const pages = {
    customers: {
      section: 'Customers',
      title: 'Customers',
      description: 'Add, find, and update customer records.',
    },
    orders: {
      section: 'Orders & payments',
      title: 'Orders & payments',
      description: 'Create orders and record customer payments.',
    },
    reports: {
      section: 'Reports & analytics',
      title: 'Reports & analytics',
      description: 'View monthly sales, collections, and outstanding balances.',
    },
  };
  const currentPage = pages[activeTab];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <p className="nav-label">Menu</p>
        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            type="button"
            className={activeTab === 'customers' ? 'active' : ''}
            aria-current={activeTab === 'customers' ? 'page' : undefined}
            onClick={() => setActiveTab('customers')}
          >
            Customers
          </button>
          <button
            type="button"
            className={activeTab === 'orders' ? 'active' : ''}
            aria-current={activeTab === 'orders' ? 'page' : undefined}
            onClick={() => setActiveTab('orders')}
          >
            Orders &amp; Payments
          </button>
          <button
            type="button"
            className={activeTab === 'reports' ? 'active' : ''}
            aria-current={activeTab === 'reports' ? 'page' : undefined}
            onClick={() => setActiveTab('reports')}
          >
            Reports
          </button>
        </nav>

      </aside>

      <div className="main-shell">

        <main className="container">
          <header className="page-heading">
            <div className="page-heading-copy">
              <h2>{currentPage.title}</h2>
              <p>{currentPage.description}</p>
            </div>
          </header>
          {activeTab === 'customers' && <CustomerManagement />}
          {activeTab === 'orders' && <OrderManagement />}
          {activeTab === 'reports' && <ReportsAnalytics />}
        </main>
      </div>
    </div>
  );
}
