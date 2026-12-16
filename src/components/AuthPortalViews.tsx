import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  AppUser,
  formatFirebaseAuthError,
  isMunicipalStaffUser,
  registerCitizenWithEmail,
  resendVerificationAndSignOut,
  resendVerificationWithCredentials,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
} from '../services/civicLocalStore';
import {
  formatVerificationPromptMessage,
  isUserEmailVerified,
} from '../utils/civicLogic';

export type AuthViewMode = 'login' | 'register' | 'admin';

interface AuthPortalViewsProps {
  mode: AuthViewMode;
  onChangeMode: (mode: AuthViewMode) => void;
  onBackToPortal: () => void;
  onAuthSuccess: (message: string, user?: AppUser) => void;
}

export const AuthPortalViews: React.FC<AuthPortalViewsProps> = ({
  mode,
  onChangeMode,
  onBackToPortal,
  onAuthSuccess,
}) => {
  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);

  // Registration state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);

  // Verification screen state
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [verificationRateLimited, setVerificationRateLimited] = useState(false);
  const [returnLoginMode, setReturnLoginMode] = useState<'login' | 'admin'>('login');
  const [showResendForm, setShowResendForm] = useState(false);
  const [resendPassword, setResendPassword] = useState('');
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  // Feedback & loading
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const resetVerificationState = () => {
    setVerificationEmail(null);
    setVerificationRateLimited(false);
    setShowResendForm(false);
    setResendPassword('');
    setResendFeedback(null);
  };

  const switchMode = (nextMode: AuthViewMode) => {
    setErrorMsg(null);
    setInfoMsg(null);
    resetVerificationState();
    onChangeMode(nextMode);
  };

  const handleGoToLoginFromVerification = () => {
    if (verificationEmail) {
      setLoginEmail(verificationEmail);
    }
    setLoginPassword('');
    setErrorMsg(null);
    setInfoMsg(null);
    resetVerificationState();
    onChangeMode(returnLoginMode);
  };

  const handleResendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationEmail) return;
    setResendFeedback(null);

    if (!resendPassword) {
      setResendFeedback({
        type: 'error',
        text: 'Enter your account password so Firebase can authorize sending a fresh verification email.',
      });
      return;
    }

    setResending(true);
    try {
      const result = await resendVerificationWithCredentials(
        verificationEmail,
        resendPassword
      );
      setResendPassword('');

      if (result.alreadyVerified && result.user) {
        const adminUser = isMunicipalStaffUser(result.user);
        if (returnLoginMode === 'admin' && !adminUser) {
          await signOutUser();
          setResendFeedback({
            type: 'error',
            text: 'Your email is verified, but only the authorized Municipal Administrator can access Admin Login.',
          });
          return;
        }
        resetVerificationState();
        onAuthSuccess(
          adminUser
            ? 'Email verified! Signed in to Municipal Admin Dashboard.'
            : 'Email verified! Signed in successfully.',
          result.user
        );
        return;
      }

      if (result.rateLimited) {
        setVerificationRateLimited(true);
        setResendFeedback({
          type: 'warning',
          text: 'Firebase rate-limited repeat emails. Wait 1–2 minutes and check Spam/Junk before requesting another link.',
        });
      } else {
        setVerificationRateLimited(false);
        setShowResendForm(false);
        setResendFeedback({
          type: 'success',
          text: `A fresh verification link was sent to ${verificationEmail}. Check Inbox, Updates, and Spam/Junk.`,
        });
      }
    } catch (err) {
      setResendFeedback({
        type: 'error',
        text: formatFirebaseAuthError(err),
      });
    } finally {
      setResending(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!loginEmail.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (!loginPassword) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await signInWithEmail(loginEmail, loginPassword, keepSignedIn);

      if (!isUserEmailVerified(signedInUser)) {
        const targetEmail = signedInUser.email || loginEmail.trim();
        const resendResult = await resendVerificationAndSignOut(signedInUser);
        setLoginPassword('');
        setReturnLoginMode(mode === 'admin' ? 'admin' : 'login');
        setVerificationRateLimited(resendResult.rateLimited);
        setShowResendForm(false);
        setResendFeedback(null);
        setVerificationEmail(targetEmail);
        return;
      }

      const adminUser = isMunicipalStaffUser(signedInUser);

      if (mode === 'admin' && !adminUser) {
        await signOutUser();
        setErrorMsg(
          'Access denied. Only the authorized Municipal Administrator account can sign in here. Use Citizen Login for resident access.'
        );
        return;
      }

      onAuthSuccess(
        adminUser
          ? 'Signed in to Municipal Admin Dashboard.'
          : 'Signed in successfully.',
        signedInUser
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!loginEmail.trim()) {
      setErrorMsg('Enter your email address above first, then click Forgot password.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(loginEmail);
      setInfoMsg(
        `Password reset link sent to ${loginEmail.trim()}. Check your inbox to reset your password.`
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter carefully.');
      return;
    }
    if (!agreedTerms) {
      setErrorMsg('Please agree to the Citizen Charter and Terms of Service to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const registeredEmail = await registerCitizenWithEmail({
        fullName,
        email: regEmail,
        password: regPassword,
      });
      setRegPassword('');
      setConfirmPassword('');
      setReturnLoginMode('login');
      setVerificationRateLimited(false);
      setShowResendForm(false);
      setResendFeedback(null);
      setVerificationEmail(registeredEmail);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleSubmitting(true);
    try {
      const googleUser = await signInWithGoogle();

      if (!isUserEmailVerified(googleUser)) {
        const targetEmail = googleUser.email || '';
        const resendResult = await resendVerificationAndSignOut(googleUser);
        setReturnLoginMode(mode === 'admin' ? 'admin' : 'login');
        setVerificationRateLimited(resendResult.rateLimited);
        setShowResendForm(false);
        setResendFeedback(null);
        setVerificationEmail(targetEmail);
        return;
      }

      const adminUser = isMunicipalStaffUser(googleUser);

      if (mode === 'admin' && !adminUser) {
        await signOutUser();
        setErrorMsg(
          'Access denied. This Google account does not have Municipal Administrator access. Sign in with the authorized administrator account or use Citizen Login.'
        );
        return;
      }

      onAuthSuccess(
        adminUser
          ? 'Signed in to Municipal Admin Dashboard.'
          : 'Signed in with Google.',
        googleUser
      );
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 flex flex-col">
      {/* Top Dark Government Portal Strip */}
      <div className="bg-[#0B1931] text-slate-200 border-b border-white/10 text-xs">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-2.5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-2 text-slate-200 hover:text-white font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Civic Tracker Public Portal</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Official Government Public Portal</span>
          </span>
        </div>
      </div>

      {/* Main Centered Auth Card Container */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        {verificationEmail ? (
          <div className="w-full max-w-[460px]">
            <div
              role="region"
              aria-labelledby="verify-email-heading"
              className="bg-white rounded-2xl shadow-xl shadow-slate-200/70 border border-slate-200/80 border-t-4 border-t-blue-600 p-7 sm:p-8 space-y-6 text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-600/25">
                <MailCheck className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <h1
                  id="verify-email-heading"
                  className="text-2xl font-bold text-slate-900 tracking-tight"
                >
                  Verify Your Email
                </h1>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {formatVerificationPromptMessage(verificationEmail)}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed pt-1">
                  Check your Inbox, Updates, or Spam/Junk folder for an email from{' '}
                  <span className="font-mono text-slate-700">
                    noreply@civic-tracker-225f0.firebaseapp.com
                  </span>
                  .
                </p>
              </div>

              {verificationRateLimited && !resendFeedback && (
                <div
                  role="alert"
                  className="text-left flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Firebase already sent an email recently and rate-limited an immediate repeat send. Check your Spam/Junk folder or wait 1–2 minutes before resending.
                  </span>
                </div>
              )}

              {resendFeedback && (
                <div
                  role={resendFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`text-left flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                    resendFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : resendFeedback.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {resendFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        resendFeedback.type === 'warning' ? 'text-amber-600' : 'text-red-600'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{resendFeedback.text}</span>
                </div>
              )}

              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={handleGoToLoginFromVerification}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Login</span>
                </button>

                {!showResendForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowResendForm(true);
                      setResendFeedback(null);
                    }}
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Resend Verification Email
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => void handleResendSubmit(e)}
                    className="text-left bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5"
                  >
                    <label
                      htmlFor="resend-password-input"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Confirm password to resend verification link
                    </label>
                    <input
                      id="resend-password-input"
                      type="password"
                      autoComplete="current-password"
                      value={resendPassword}
                      onChange={(e) => setResendPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-10 px-3 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={resending}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {resending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                        <span>{resending ? 'Sending...' : 'Send Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowResendForm(false);
                          setResendPassword('');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Back to Civic Tracker Public Portal
                </button>
              </div>
            </div>
          </div>
        ) : mode === 'login' || mode === 'admin' ? (
          <div className="w-full max-w-[460px] space-y-5">
            {/* Citizen / Municipal Admin Login Card */}
            <div
              className={`bg-white rounded-2xl shadow-xl shadow-slate-200/70 border border-slate-200/80 border-t-4 p-7 sm:p-8 space-y-6 ${
                mode === 'admin' ? 'border-t-slate-900' : 'border-t-blue-600'
              }`}
            >
              {/* Mode Switcher: Citizen Login vs Admin Login */}
              <div
                role="tablist"
                aria-label="Account sign-in mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Citizen Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'admin'}
                  onClick={() => switchMode('admin')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    mode === 'admin'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Admin Login
                </button>
              </div>

              <div className="text-center space-y-2">
                <div
                  className={`w-12 h-12 rounded-xl text-white flex items-center justify-center mx-auto shadow-md ${
                    mode === 'admin'
                      ? 'bg-slate-900 shadow-slate-900/20'
                      : 'bg-blue-600 shadow-blue-600/25'
                  }`}
                >
                  {mode === 'admin' ? (
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  ) : (
                    <Shield className="w-6 h-6" aria-hidden="true" />
                  )}
                </div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight pt-1">
                  {mode === 'admin' ? 'Municipal Admin Login' : 'Citizen & Staff Login'}
                </h1>
                <p className="text-sm text-slate-500">
                  {mode === 'admin'
                    ? 'Sign in with the authorized administrator account to view all reported issues and mark problems solved.'
                    : 'Enter your credentials to access your grievance dashboard.'}
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleLoginSubmit(e)} noValidate className="space-y-4">
                {/* Email Address */}
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder={
                        mode === 'admin'
                          ? 'Enter authorized admin email'
                          : 'e.g. citizen@civictracker.com'
                      }
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Password <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleForgotPassword()}
                      className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="w-11 h-11 border-l border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Keep me signed in */}
                <label className="inline-flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                  />
                  <span>Keep me signed in</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className={`w-full min-h-[48px] px-5 py-3 rounded-xl disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer ${
                    mode === 'admin'
                      ? 'bg-slate-900 hover:bg-slate-800'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? 'Signing In...'
                      : mode === 'admin'
                      ? 'Sign In to Admin Dashboard'
                      : 'Sign In to Account'}
                  </span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                {mode === 'admin' ? (
                  <>
                    Looking for the resident portal?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    >
                      Switch to Citizen Login
                    </button>
                  </>
                ) : (
                  <>
                    Don&apos;t have a citizen account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    >
                      Register as Citizen
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Verified Google Authentication Card */}
            <div className="bg-white/95 rounded-2xl shadow-md shadow-slate-200/60 border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Info className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>
                  {mode === 'admin'
                    ? 'Administrator Access (Google or Email)'
                    : 'Verified Google Sign-In'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {mode === 'admin'
                  ? 'Restricted to the authorized Municipal Administrator account. Sign in with Google below or use your Firebase administrator email and password above.'
                  : 'Citizens and authorized municipal administrators can sign in securely using Google Authentication.'}
              </p>

              <button
                type="button"
                disabled={submitting || googleSubmitting}
                onClick={() => void handleGoogleAuth()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {googleSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" aria-hidden="true" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>
            </div>
          </div>
        ) : (
          /* Citizen Registration Card */
          <div className="w-full max-w-[460px]">
            <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/70 border border-slate-200/80 border-t-4 border-t-blue-600 p-7 sm:p-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md shadow-blue-600/25">
                  <UserPlus className="w-6 h-6" aria-hidden="true" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight pt-1">
                  Citizen Registration
                </h1>
                <p className="text-sm text-slate-500">
                  Create your verified citizen profile to report neighborhood grievances and track municipal resolutions.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleRegisterSubmit(e)} noValidate className="space-y-4">
                {/* Full Name */}
                <div>
                  <label
                    htmlFor="reg-fullname"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="reg-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Eleanor Vance"
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="w-11 h-11 border-l border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600">
                    <span className="w-11 h-11 bg-slate-50/70 border-r border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-11 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="w-11 h-11 border-l border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Agreement Checkbox */}
                <label className="flex items-start gap-2.5 text-xs text-slate-600 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer shrink-0"
                  />
                  <span>
                    I agree to the{' '}
                    <span className="text-blue-600 font-medium">Citizen Charter</span>,{' '}
                    <span className="text-blue-600 font-medium">Terms of Service</span>, and
                    verify that information provided is accurate.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{submitting ? 'Creating Account...' : 'Register as Citizen'}</span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-2 text-center text-xs text-slate-500">
                <div>
                  Already have a citizen account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                  >
                    Sign In to Account
                  </button>
                </div>

                <button
                  type="button"
                  disabled={submitting || googleSubmitting}
                  onClick={() => void handleGoogleAuth()}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
                >
                  <span>Or continue with Google</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
