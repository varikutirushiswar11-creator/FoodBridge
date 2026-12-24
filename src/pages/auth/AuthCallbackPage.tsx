import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';

export const AuthCallbackPage: React.FC = () => {
  const { user, pendingOAuthUser, loading, dbError } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [oauthError, setOauthError] = useState('');

  useEffect(() => {
    const err = searchParams.get('error');
    const errDesc = searchParams.get('error_description');
    if (err) {
      setOauthError(errDesc || 'Google authentication was cancelled or failed.');
    }
  }, [searchParams]);

  useEffect(() => {
    if (loading || oauthError) return;
    if (user) {
      const routes = {
        DONOR: '/donor',
        NGO: '/ngo',
        VOLUNTEER: '/volunteer',
        ADMIN: '/admin',
      };
      navigate(routes[user.role], { replace: true });
    } else if (pendingOAuthUser) {
      navigate('/complete-profile', { replace: true });
    }
  }, [user, pendingOAuthUser, loading, oauthError, navigate]);

  const displayError = oauthError || dbError;

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md fb-card p-7 text-center space-y-4">
        <div className="flex justify-center">
          <FoodBridgeLogo size="md" />
        </div>
        {displayError ? (
          <>
            <div className="p-3.5 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
            <Link to="/login" className="fb-btn-primary inline-block px-5 py-2.5 text-sm">
              Return to Sign In
            </Link>
          </>
        ) : (
          <div className="py-4 space-y-2">
            <Loader2 className="w-7 h-7 animate-spin text-[#168A36] mx-auto" />
            <p className="text-sm font-semibold text-[#17231B]">Completing Google Sign-In...</p>
            <p className="text-xs text-[#68746C]">
              Verifying your session and loading your FoodBridge profile.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
