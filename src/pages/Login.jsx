// SmartSpend AI - Login Page

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import {
  WalletCards,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Lock,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import useAuth from '../context/useAuth';
import { GOOGLE_CLIENT_ID, isGoogleOAuthConfigured } from '../config/oauth';

const getReadableAuthError = (err) => {
  if (!err) {
    return 'Authentication failed. Please try again.';
  }

  if (err.response) {
    const status = err.response.status;
    const serverMessage = err.response.data?.message;

    if (status === 400) {
      return serverMessage || 'Invalid Google login request. Please try again.';
    }
    if (status === 401) {
      return serverMessage || 'Your Google sign-in token is invalid or expired. Please sign in again.';
    }
    if (status === 403) {
      return serverMessage || 'Please use a Google account with a verified email address.';
    }
    if (status === 409) {
      return serverMessage || 'An account conflict occurred for this email address.';
    }
    if (status >= 500) {
      return serverMessage || 'Authentication server encountered an error. Please try again shortly.';
    }
    return serverMessage || 'Authentication failed. Please try again.';
  }

  if (err.code === 'ECONNABORTED') {
    return 'Authentication request timed out. Please check your connection and try again.';
  }

  if (err.request) {
    return 'Cannot reach the SmartSpend AI backend server. Please verify the server is running and try again.';
  }

  return err.message || 'Unable to complete Google sign-in. Please try again.';
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isAuthenticated,
    loading,
    sessionExpired,
    clearSessionExpired,
    loginWithGoogle,
  } = useAuth();

  const googleButtonRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/';
  const oauthConfigured = isGoogleOAuthConfigured();

  const handleGoogleResponse = useCallback(
    async (response) => {
      clearSessionExpired();

      if (!response || !response.credential) {
        setError('Google sign-in was cancelled or did not return an ID token.');
        return;
      }

      setError('');
      setIsSubmitting(true);

      try {
        await loginWithGoogle(response.credential);
        navigate(from, { replace: true });
      } catch (err) {
        setError(getReadableAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
    },
    [clearSessionExpired, from, loginWithGoogle, navigate]
  );

  useEffect(() => {
    if (!oauthConfigured || loading || isAuthenticated) {
      return undefined;
    }

    let isMounted = true;
    let pollInterval = null;
    let timeoutTimer = null;

    const initializeGoogleButton = () => {
      if (!isMounted || !window.google?.accounts?.id || !googleButtonRef.current) {
        return false;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        const containerWidth = googleButtonRef.current.clientWidth || 320;
        const buttonWidth = Math.min(360, Math.max(220, containerWidth));

        googleButtonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'outline',
          size: 'large',
          type: 'standard',
          shape: 'rectangular',
          text: 'continue_with',
          logo_alignment: 'left',
          width: buttonWidth,
        });

        setGsiReady(true);
        return true;
      } catch {
        setError('Failed to initialize Google Sign-In. Please reload the page.');
        return true;
      }
    };

    if (!initializeGoogleButton()) {
      pollInterval = setInterval(() => {
        if (initializeGoogleButton()) {
          clearInterval(pollInterval);
          clearTimeout(timeoutTimer);
        }
      }, 150);

      timeoutTimer = setTimeout(() => {
        clearInterval(pollInterval);
        if (isMounted && !window.google?.accounts?.id) {
          setError(
            'Unable to load Google Sign-In script. Please check your internet connection or browser extensions.'
          );
        }
      }, 10000);
    }

    return () => {
      isMounted = false;
      if (pollInterval) clearInterval(pollInterval);
      if (timeoutTimer) clearTimeout(timeoutTimer);
    };
  }, [handleGoogleResponse, isAuthenticated, loading, oauthConfigured]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 antialiased">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mb-3" />
        <p className="text-sm font-semibold text-slate-700">Loading SmartSpend AI...</p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl">
        <div className="lg:col-span-5 bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 p-7 sm:p-10 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
                <WalletCards className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-bold tracking-tight text-white">
                    SmartSpend
                  </span>
                  <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-indigo-300 border border-indigo-400/30">
                    AI
                  </span>
                </div>
                <p className="text-xs text-indigo-200/70">Personal Finance</p>
              </div>
            </div>

            <div className="mt-10 sm:mt-12 space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 border border-indigo-400/20 px-3 py-1 text-xs font-semibold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                Modern Finance SaaS
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                Smart expense tracking & budgeting.
              </h1>
              <p className="text-sm text-indigo-200/80 leading-relaxed">
                Take complete control of your personal finances with automated insights, category limits, and interactive analytics.
              </p>
            </div>

            <div className="mt-8 space-y-3.5 text-xs text-indigo-100/90">
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <span>Real-time budget tracking & proactive warnings</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <span>Custom categories & interactive spending analytics</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <span>Verified Google OAuth 2.0 & JWT session security</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-8 sm:pt-10 border-t border-indigo-800/50 mt-8 sm:mt-10 flex items-center justify-between text-xs text-indigo-300/80">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Protected by Google OAuth
            </span>
            <span>Indian Rupee (₹)</span>
          </div>
        </div>

        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between">
          <div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Welcome back
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">
                Sign in with your Google account to access your SmartSpend AI dashboard and transactions.
              </p>
            </div>

            {sessionExpired && !error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-medium text-amber-800"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <span>Your authentication session has expired. Please sign in again with Google.</span>
              </div>
            )}

            {!oauthConfigured && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Google OAuth is not configured. Set <code className="font-semibold">VITE_GOOGLE_CLIENT_ID</code> in your environment variables and restart the app.
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-8 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6">
              <div className="text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-[11px] font-semibold text-indigo-700">
                  <Lock className="h-3 w-3" />
                  Single Sign-On
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Continue with Google
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  We verify your Google identity securely on our backend without storing any passwords.
                </p>
              </div>

              <div className="mt-6 flex flex-col items-center justify-center">
                {oauthConfigured ? (
                  <>
                    <div
                      ref={googleButtonRef}
                      className={`flex w-full justify-center overflow-hidden min-h-[44px] ${
                        isSubmitting ? 'pointer-events-none opacity-60' : ''
                      }`}
                    />
                    {!gsiReady && !error && (
                      <div className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                        <span>Loading Google Sign-In...</span>
                      </div>
                    )}
                    {isSubmitting && (
                      <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Verifying credentials with server...</span>
                      </div>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex w-full max-w-[320px] cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-400"
                  >
                    Google Sign-In Unavailable
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 mt-8 space-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-2 text-slate-600 font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>End-to-end backend token verification</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Your Google ID token is verified with Google Identity Services on the SmartSpend AI server before issuing your session JWT.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
