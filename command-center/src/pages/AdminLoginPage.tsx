import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';

export const AdminLoginPage: React.FC = () => {
  const { loginAdmin, isLiveSupabase } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorization failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6FAF7] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md cc-card p-7 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-[#075C27] text-white flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#17231B]">
              FoodBridge Command Center
            </h1>
            <p className="text-xs text-[#5E6B62]">Authorized Administrative Access Only</p>
          </div>
        </div>

        {!isLiveSupabase && (
          <div className="mb-4 p-3 rounded-xl bg-[#FFF5E5] border border-[#F5D8A0] text-[#B87300] text-xs">
            Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
            <code>command-center/.env</code> pointing to your FoodBridge Supabase project.
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#17231B] mb-1.5">
              Administrative Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5E6B62] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@foodbridge.org"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E2EAE4] focus:outline-none focus:border-[#168A36]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#17231B] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#5E6B62] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E2EAE4] focus:outline-none focus:border-[#168A36]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="cc-btn-primary w-full py-2.5 text-sm"
          >
            {submitting ? 'Verifying Admin Privileges...' : 'Sign In to Command Center'}
          </button>
        </form>

        <p className="text-[11px] text-[#5E6B62] mt-5 text-center">
          Public registration is disabled. Staff accounts are provisioned by Super Admins via
          Supabase Auth &amp; <code>admin_profiles</code>.
        </p>
      </div>
    </div>
  );
};
