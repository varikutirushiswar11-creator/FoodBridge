import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle, isLiveSupabase } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const redirectByRole = (role: UserRole) => {
    const routes: Record<UserRole, string> = {
      DONOR: '/donor',
      NGO: '/ngo',
      VOLUNTEER: '/volunteer',
      ADMIN: '/admin',
    };
    navigate(routes[role]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await login(email, password);
      if (profile) {
        redirectByRole(profile.role);
      } else {
        navigate('/complete-profile');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <Link
          to="/welcome"
          className="inline-flex items-center gap-1.5 text-sm text-[#68746C] hover:text-[#17231B] mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Welcome
        </Link>

        <div className="fb-card p-6 sm:p-8">
          <div className="mb-6">
            <FoodBridgeLogo size="md" />
            <h1 className="text-xl font-bold text-[#17231B] mt-4">Welcome back</h1>
            <p className="text-sm text-[#68746C] mt-1">
              Sign in to access your FoodBridge dashboard.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <GoogleSignInButton onClick={handleGoogle} loading={googleLoading} />

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E4EBE5]" />
              <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#68746C]">
                or sign in with email
              </span>
              <div className="flex-grow border-t border-[#E4EBE5]" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 mt-3">
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#68746C] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.org"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#17231B]">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#168A36] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#68746C] absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required={isLiveSupabase}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-[#68746C] hover:text-[#17231B]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="fb-btn-primary w-full py-2.5 text-sm"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {!isLiveSupabase && (
            <div className="mt-5 pt-4 border-t border-[#E4EBE5]">
              <p className="text-[11px] font-semibold text-[#68746C] uppercase tracking-wider mb-2">
                Demo Quick Fill
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Donor', email: 'donor@greenleaf.org' },
                  { label: 'NGO (Verified)', email: 'ngo@hopehaven.org' },
                  { label: 'Volunteer', email: 'volunteer@foodbridge.org' },
                  { label: 'Admin', email: 'admin@foodbridge.org' },
                ].map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    onClick={() => {
                      setEmail(d.email);
                      setPassword('demo1234');
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-[#F7FAF8] border border-[#E4EBE5] hover:border-[#168A36] text-[#17231B] text-left truncate"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-xs text-[#68746C] mt-6">
            New to FoodBridge?{' '}
            <Link to="/register" className="text-[#168A36] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
