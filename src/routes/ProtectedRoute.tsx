import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#E6F5E9] border-t-[#168A36] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/welcome" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const roleHome: Record<UserRole, string> = {
      DONOR: '/donor',
      NGO: '/ngo',
      VOLUNTEER: '/volunteer',
      ADMIN: '/admin',
    };
    return <Navigate to={roleHome[user.role]} replace />;
  }

  return <>{children}</>;
};
