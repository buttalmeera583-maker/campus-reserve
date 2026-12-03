import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { validatePasswordStrength } from '../lib/formatters';
import { requireSupabase, supabase } from '../lib/supabase';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { isPasswordRecovery, clearPasswordRecovery, session, loading: authLoading } = useAuth();

  const [recoveryReady, setRecoveryReady] = useState(false);
  const [linkInvalid, setLinkInvalid] = useState(false);
  const [checkingLink, setCheckingLink] = useState(true);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const urlError =
      hashParams.get('error') ||
      hashParams.get('error_code') ||
      searchParams.get('error') ||
      searchParams.get('error_code');

    if (urlError) {
      setLinkInvalid(true);
      setCheckingLink(false);
      return;
    }

    if (isPasswordRecovery) {
      setRecoveryReady(true);
      setCheckingLink(false);
      return;
    }

    if (!supabase) {
      setCheckingLink(false);
      setLinkInvalid(true);
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && nextSession)) {
        setRecoveryReady(true);
        setLinkInvalid(false);
        setCheckingLink(false);
      }
    });

    // Give Supabase URL token/code exchange a brief window to settle
    const timer = window.setTimeout(() => {
      if (!authLoading) {
        if (session) {
          setRecoveryReady(true);
        } else {
          setLinkInvalid(true);
        }
        setCheckingLink(false);
      }
    }, 1200);

    return () => {
      subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, [isPasswordRecovery, session, authLoading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      setErrorMessage(strengthError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const client = requireSupabase();
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        setErrorMessage(error.message);
        return;
      }

      clearPasswordRecovery();
      await client.auth.signOut();
      toast.success('Password updated successfully. Please sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-6 py-12 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8">
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo showSubtext />
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          {checkingLink ? (
            <div className="flex flex-col items-center py-6 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-teal-800 dark:text-teal-400" />
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Verifying your reset link...
              </p>
            </div>
          ) : linkInvalid && !recoveryReady ? (
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
                Reset link is invalid or expired
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Password reset links expire after a short period or can only be used once. Please
                request a fresh link.
              </p>
              <Link
                to="/forgot-password"
                className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Request a new reset link
              </Link>
            </div>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Set a new password
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Choose a strong password to secure your Campus Reserve account.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="reset-password"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    New password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="reset-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars, letter + number"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Confirm new password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="reset-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-900 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? 'Updating password...' : 'Update Password'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
