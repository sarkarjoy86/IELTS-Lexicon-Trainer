import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  User,
  CheckCircle2,
  RefreshCw,
  LogOut,
  AlertCircle,
  Cloud,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  isUserVerified,
  prewarmGoogleAuth,
  signInWithGoogleAccount,
  registerWithEmail,
  loginWithEmail,
  resendVerificationLink,
  refreshCurrentUserVerification,
  resetPasswordForEmail,
  logoutUser,
} from '../utils/firebaseClient';

export default function AuthModal({
  isOpen,
  onClose,
  authUser,
  onUserUpdated,
  reasonMessage = '',
}) {
  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'reset'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      prewarmGoogleAuth();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const needsEmailVerification = authUser && !isUserVerified(authUser);

  const formatFirebaseError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') return 'This email is already registered. Please sign in instead.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect email or password.';
    }
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google Sign-In popup. Click the "Pop-up blocked" icon in your address bar → Allow pop-ups, then click Continue with Google again (or sign in with Email below).';
    }
    if (code === 'auth/popup-closed-by-user') return 'Google sign-in popup was closed before completing.';
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a minute and try again.';
    return err?.message || 'Authentication failed.';
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const res = await signInWithGoogleAccount();
      if (res?.redirected) {
        setInfoMsg('Redirecting to Google Sign-In...');
        return;
      }
      if (res?.user) {
        onUserUpdated?.(res.user);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(formatFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      if (tab === 'register') {
        const user = await registerWithEmail({ fullName, email, password });
        onUserUpdated?.(user);
        setInfoMsg(
          `Verification link sent to ${user.email}! Open your email inbox (or Spam folder) and click the link to complete registration.`
        );
      } else if (tab === 'login') {
        const user = await loginWithEmail({ email, password });
        onUserUpdated?.(user);
        if (isUserVerified(user)) {
          onClose?.();
        } else {
          setInfoMsg('Please verify your email link first to activate Cloud Sync.');
        }
      } else if (tab === 'reset') {
        await resetPasswordForEmail(email);
        setInfoMsg('Password reset link sent to your email!');
      }
    } catch (err) {
      setErrorMsg(formatFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const refreshed = await refreshCurrentUserVerification();
      // Force fresh object reference for React state if verified changed
      if (refreshed && isUserVerified(refreshed)) {
        onUserUpdated?.(Object.assign(Object.create(Object.getPrototypeOf(refreshed)), refreshed));
        onClose?.();
      } else {
        setErrorMsg('Email is not verified yet. Please click the verification link in your inbox first.');
      }
    } catch (err) {
      setErrorMsg(formatFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendLink = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await resendVerificationLink();
      setInfoMsg('A fresh verification link has been sent to your email!');
    } catch (err) {
      setErrorMsg(formatFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {needsEmailVerification
                  ? 'Verify Your Email Address'
                  : authUser
                    ? 'Cloud Account Active'
                    : 'Sign In for Cloud Sync'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sync progress, daily mission, custom words &amp; API key across PC and Mobile
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {reasonMessage && !authUser && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs font-medium text-amber-800 dark:text-amber-200">
            🔒 {reasonMessage}
          </div>
        )}

        {!isFirebaseConfigured && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Firebase Environment Keys Not Added Yet
            </div>
            <p>
              Add <code className="font-mono-code">VITE_FIREBASE_API_KEY</code>,{' '}
              <code className="font-mono-code">VITE_FIREBASE_PROJECT_ID</code>, and the other Firebase config variables in Vercel / <code className="font-mono-code">.env</code> to enable live Cloud Sign-In. You can still practice all 1,200 words locally right now!
            </p>
          </div>
        )}

        {/* CASE 1: PENDING EMAIL VERIFICATION SCREEN */}
        {needsEmailVerification ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 text-xs text-indigo-900 dark:text-indigo-200 space-y-2">
              <div className="font-bold text-sm">Check your inbox: {authUser.email}</div>
              <p className="leading-relaxed">
                We sent a verification link to your email address. Click that link in your email to complete registration—then tap the button below!
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                {infoMsg}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleCheckVerified}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busy ? 'Checking...' : "I've Clicked the Verification Link"}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={handleResendLink}
                className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Resend Email
              </button>

              <button
                type="button"
                onClick={async () => {
                  await logoutUser();
                  onUserUpdated?.(null);
                }}
                className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Use Different Account
              </button>
            </div>
          </div>
        ) : authUser && isUserVerified(authUser) ? (
          /* CASE 2: ALREADY SIGNED IN & VERIFIED ACCOUNT PROFILE */
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Profile'}
                  className="w-11 h-11 rounded-full object-cover border border-indigo-300"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center">
                  {(authUser.displayName || authUser.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {authUser.displayName || 'IELTS Candidate'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {authUser.email}
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  <CheckCircle2 className="w-3 h-3" /> Verified • Persistent Login Active
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await logoutUser();
                onUserUpdated?.(null);
                onClose?.();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-bold text-xs flex items-center justify-center gap-2 hover:bg-rose-100 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out from This Device
            </button>
          </div>
        ) : (
          /* CASE 3: SIGN IN / CREATE ACCOUNT FORM */
          <div className="space-y-4">
            {/* Google One-Click Sign In */}
            <button
              type="button"
              disabled={busy || !isFirebaseConfigured}
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-4 rounded-xl bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white border-2 border-slate-200 dark:border-slate-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-2xs transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.98-5.14H1.01v3.14C3.02 21.17 7.19 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.02 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.01C.37 7.45 0 8.9 0 10.43s.37 2.98 1.01 4.26l4.01-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.02 2.83 1.01 6.83l4.01 3.14c.99-2.95 3.74-5.22 6.98-5.22Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="shrink-0 mx-3 text-[11px] font-semibold uppercase text-slate-400">
                Or with Email Verification
              </span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            {/* Mode Switch Pills */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  tab === 'login'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  tab === 'register'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {tab === 'register' && (
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address (Gmail, etc.)"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {tab !== 'reset' && (
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min 6 characters)"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !isFirebaseConfigured}
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Please wait...'
                  : tab === 'register'
                    ? 'Register & Send Verification Email'
                    : tab === 'reset'
                      ? 'Send Password Reset Link'
                      : 'Sign In'}
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Stays signed in on this device
              </span>
              {tab === 'login' ? (
                <button
                  type="button"
                  onClick={() => setTab('reset')}
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              ) : (
                tab === 'reset' && (
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
