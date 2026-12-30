import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Building2, Eye, EyeOff, Truck, Utensils } from 'lucide-react';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';

type PublicRole = Exclude<UserRole, 'ADMIN'>;

export const RegisterPage: React.FC = () => {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<PublicRole>('DONOR');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [address, setAddress] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('Two-Wheeler');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleRegister = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await register({
        email,
        password,
        full_name: fullName,
        phone,
        role,
        organisationOrBusinessName: orgName,
        address,
        registrationNumber: regNumber,
        vehicleType,
      });
      const routeMap: Record<UserRole, string> = {
        DONOR: '/donor',
        NGO: '/ngo',
        VOLUNTEER: '/volunteer',
        ADMIN: '/admin',
      };
      navigate(routeMap[profile.role]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'object' &&
              err !== null &&
              'message' in err &&
              typeof (err as { message?: unknown }).message === 'string'
            ? (err as { message: string }).message
            : 'Registration failed.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] py-8 px-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-lg">
        <Link
          to="/welcome"
          className="inline-flex items-center gap-1.5 text-sm text-[#68746C] hover:text-[#17231B] mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Welcome
        </Link>

        <div className="fb-card p-6 sm:p-8">
          <FoodBridgeLogo size="md" />
          <h1 className="text-xl font-bold text-[#17231B] mt-4">Create your account</h1>
          <p className="text-sm text-[#68746C] mt-1">
            Select your role to join the surplus food redistribution network.
          </p>

          {/* Role Selector (Admin excluded from public registration) */}
          <div className="grid grid-cols-3 gap-2.5 mt-5">
            {[
              { id: 'DONOR' as PublicRole, label: 'Donor', icon: Utensils },
              { id: 'NGO' as PublicRole, label: 'NGO', icon: Building2 },
              { id: 'VOLUNTEER' as PublicRole, label: 'Volunteer', icon: Truck },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-colors ${
                  role === item.id
                    ? 'bg-[#E6F5E9] border-[#168A36] text-[#075C27]'
                    : 'bg-white border-[#E4EBE5] text-[#68746C] hover:bg-[#F7FAF8]'
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-xs font-semibold">{item.label}</span>
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-4 space-y-3">
            <GoogleSignInButton
              onClick={handleGoogleRegister}
              loading={googleLoading}
              label={`Continue with Google as ${role}`}
            />
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E4EBE5]" />
              <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#68746C]">
                or register with email
              </span>
              <div className="flex-grow border-t border-[#E4EBE5]" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 mt-3">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organisation.org"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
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

            {role !== 'VOLUNTEER' && (
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  {role === 'DONOR' ? 'Restaurant / Business Name' : 'NGO / Organisation Name'}
                </label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder={role === 'DONOR' ? 'e.g. GreenLeaf Kitchen' : 'e.g. HopeHaven Trust'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
            )}

            {role === 'NGO' && (
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  NGO Registration Number
                </label>
                <input
                  type="text"
                  required
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="e.g. NGO-KA-2024-1029"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
            )}

            {role === 'VOLUNTEER' ? (
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  Vehicle Type
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] bg-white focus:outline-none focus:border-[#168A36]"
                >
                  <option value="Two-Wheeler">Two-Wheeler / Scooter</option>
                  <option value="Car / Van">Car / Delivery Van</option>
                  <option value="Bicycle">Bicycle</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  Full Address
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Area, City"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="fb-btn-primary w-full py-2.5 text-sm mt-2"
            >
              {submitting ? 'Creating Account...' : `Register as ${role}`}
            </button>
          </form>

          <p className="text-center text-xs text-[#68746C] mt-5">
            Already have an account?{' '}
            <Link to="/login" className="text-[#168A36] font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
