// SmartSpend AI - App Component

import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import TransactionModal from './components/TransactionModal';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Analytics from './pages/Analytics';
import Budget from './pages/Budget';
import Reports from './pages/Reports';
import Login from './pages/Login';
import useAuth from './context/useAuth';
import {
  getTransactions,
  saveTransactions,
  normalizeTransaction,
  getCategories,
  saveCategories,
  getBudget,
  saveBudget,
} from './utils/storage';

export default function App() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [transactions, setTransactions] = useState(() => getTransactions());
  const [categories, setCategories] = useState(() => getCategories());
  const [budget, setBudget] = useState(() => getBudget());

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveCategories(categories);
  }, [categories]);

  useEffect(() => {
    saveBudget(budget);
  }, [budget]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  const handleAddTransaction = (newTransaction) => {
    const normalized = normalizeTransaction(newTransaction);
    if (normalized) {
      setTransactions((prev) => [normalized, ...prev]);
    }
  };

  const handleDeleteTransaction = (id) => {
    setTransactions((prev) =>
      prev.filter((transaction) => transaction && transaction.id !== id)
    );
  };

  const handleAddCategory = (newCategory) => {
    if (!newCategory || !newCategory.name) return;
    setCategories((prev) => {
      const exists = prev.some(
        (c) => c.name.toLowerCase() === newCategory.name.toLowerCase()
      );
      if (exists) return prev;
      return [...prev, newCategory];
    });
  };

  if (location.pathname === '/login') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden">
          <Header
            onMenuClick={() => setSidebarOpen((prev) => !prev)}
            onOpenAddModal={() => setIsModalOpen(true)}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">
              <Routes>
                <Route
                  path="/"
                  element={
                    <Dashboard
                      transactions={transactions}
                      budget={budget}
                      onOpenAddModal={() => setIsModalOpen(true)}
                    />
                  }
                />

                <Route
                  path="/transactions"
                  element={
                    <Transactions
                      transactions={transactions}
                      categories={categories}
                      onOpenAddModal={() => setIsModalOpen(true)}
                      onDeleteTransaction={handleDeleteTransaction}
                    />
                  }
                />

                <Route
                  path="/analytics"
                  element={<Analytics transactions={transactions} />}
                />

                <Route
                  path="/budget"
                  element={
                    <Budget
                      key={budget}
                      transactions={transactions}
                      budget={budget}
                      onSaveBudget={(newBudget) => setBudget(newBudget)}
                    />
                  }
                />

                <Route
                  path="/reports"
                  element={<Reports transactions={transactions} />}
                />

                <Route
                  path="/settings"
                  element={
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
                      <h2 className="text-xl font-bold text-slate-900">Account Settings</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Manage your authenticated SmartSpend AI Google session.
                      </p>

                      {user && (
                        <div className="mt-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3.5 min-w-0">
                            {typeof user.profilePicture === 'string' &&
                            /^https?:\/\//i.test(user.profilePicture) ? (
                              <img
                                src={user.profilePicture}
                                alt={user.name}
                                referrerPolicy="no-referrer"
                                className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-base font-bold text-white">
                                {(user.name || 'U').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900">
                                {user.name}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {user.email}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={logout}
                            className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-colors"
                          >
                            Log out
                          </button>
                        </div>
                      )}
                    </div>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </main>
        </div>

        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onAddTransaction={handleAddTransaction}
          categories={categories}
          onAddCategory={handleAddCategory}
        />
      </div>
    </ProtectedRoute>
  );
}
