// SmartSpend AI - Protected Route Wrapper

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { WalletCards } from 'lucide-react';
import useAuth from '../context/useAuth';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 antialiased">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 mb-4">
          <WalletCards className="h-6 w-6" />
        </div>
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mb-3" />
        <p className="text-sm font-semibold text-slate-700">
          Checking authentication...
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Securing your SmartSpend AI workspace
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
