import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm text-[#68746C] hover:text-[#17231B] mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>

        <div className="fb-card p-6 sm:p-8">
          <FoodBridgeLogo size="md" />
          <h1 className="text-xl font-bold text-[#17231B] mt-4">Reset Password</h1>
          <p className="text-sm text-[#68746C] mt-1">
            Enter your registered email to receive a password reset link.
          </p>

          {sent ? (
            <div className="mt-6 p-4 rounded-xl bg-[#E6F5E9] text-[#075C27] text-sm flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Reset instructions sent</p>
                <p className="text-xs mt-1">
                  If an account exists for <span className="font-medium">{email}</span>, you will
                  receive a password reset link shortly.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 mt-5">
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
              <button type="submit" className="fb-btn-primary w-full py-2.5 text-sm">
                Send Reset Link
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
