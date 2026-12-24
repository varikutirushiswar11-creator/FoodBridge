import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, Truck, Utensils } from 'lucide-react';
import { FoodBridgeLogo } from '../../components/common/FoodBridgeLogo';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';

type PublicRole = Exclude<UserRole, 'ADMIN'>;

export const CompleteProfilePage: React.FC = () => {
  const { user, pendingOAuthUser, completeOAuthProfile, logout } = useAuth();
  const navigate = useNavigate();

  const savedIntended = sessionStorage.getItem('foodbridge_oauth_intended_role') as PublicRole | null;
  const [role, setRole] = useState<PublicRole>(
    savedIntended && ['DONOR', 'NGO', 'VOLUNTEER'].includes(savedIntended) ? savedIntended : 'DONOR'
  );

  const [fullName, setFullName] = useState(pendingOAuthUser?.fullName || '');
  const [phone, setPhone] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('Orphanage');
  const [regNumber, setRegNumber] = useState('');
  const [address, setAddress] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [vehicleType, setVehicleType] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    const routes = { DONOR: '/donor', NGO: '/ngo', VOLUNTEER: '/volunteer', ADMIN: '/admin' };
    return <Navigate to={routes[user.role]} replace />;
  }

  if (!pendingOAuthUser) {
    return <Navigate to="/login" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await completeOAuthProfile({
        role,
        full_name: fullName,
        phone,
        organisationOrBusinessName: orgName,
        organisationType: orgType,
        registrationNumber: regNumber,
        address,
        serviceArea,
        isAvailable,
        vehicleType: vehicleType || 'Two-Wheeler',
        vehicleNumber,
      });
      sessionStorage.removeItem('foodbridge_oauth_intended_role');
      const routes = { DONOR: '/donor', NGO: '/ngo', VOLUNTEER: '/volunteer', ADMIN: '/admin' };
      navigate(routes[profile.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete profile setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] py-8 px-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-lg fb-card p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <FoodBridgeLogo size="md" />
          <button
            type="button"
            onClick={() => logout()}
            className="text-xs text-[#68746C] hover:text-[#DC4545]"
          >
            Cancel &amp; Sign Out
          </button>
        </div>

        <h1 className="text-xl font-bold text-[#17231B] mt-4">Complete Your Profile</h1>
        <p className="text-xs text-[#68746C] mt-1">
          Signed in with Google as <strong>{pendingOAuthUser.email}</strong>. Select your role to
          continue.
        </p>

        {/* Public Role Selection (ADMIN is never available) */}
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
                  : 'bg-white border-[#E4EBE5] text-[#68746C]'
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

        <form onSubmit={handleSubmit} className="space-y-3.5 mt-5">
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                {role === 'NGO' ? 'Contact Person Name *' : 'Full Name *'}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>
          </div>

          {role === 'DONOR' && (
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Restaurant / Business Name *
              </label>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. GreenLeaf Bistro"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>
          )}

          {role === 'NGO' && (
            <>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#17231B] mb-1">
                    Organisation Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. HopeHaven Trust"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17231B] mb-1">
                    Organisation Type *
                  </label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
                  >
                    <option value="Orphanage">Orphanage</option>
                    <option value="Shelter">Shelter</option>
                    <option value="Welfare Trust">Welfare Trust</option>
                    <option value="Community Kitchen">Community Kitchen</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#17231B] mb-1">
                  Registration Number *
                </label>
                <input
                  type="text"
                  required
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  placeholder="e.g. NGO-KA-2024-1029"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
                />
              </div>
              <p className="text-[11px] text-[#B87300] bg-[#FFF5E5] p-2.5 rounded-lg">
                Note: Your NGO verification status will be set to <strong>PENDING</strong> until an
                administrator reviews your compliance documents.
              </p>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#17231B] mb-1">Full Address *</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Area, City"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>

          {role === 'VOLUNTEER' && (
            <>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#17231B] mb-1">
                    Service Area *
                  </label>
                  <input
                    type="text"
                    required
                    value={serviceArea}
                    onChange={(e) => setServiceArea(e.target.value)}
                    placeholder="e.g. Indiranagar / Koramangala"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17231B] mb-1">
                    Vehicle Type (Optional)
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
                  >
                    <option value="">Select vehicle (optional)</option>
                    <option value="Two-Wheeler">Two-Wheeler / Scooter</option>
                    <option value="Car / Van">Car / Delivery Van</option>
                    <option value="Bicycle">Bicycle</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5 items-center">
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Vehicle number (optional)"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
                />
                <label className="flex items-center gap-2 text-xs font-medium text-[#17231B]">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="accent-[#075C27]"
                  />
                  <span>Available for pickups now</span>
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="fb-btn-primary w-full py-2.5 text-sm mt-2"
          >
            {submitting ? 'Saving Profile...' : `Complete ${role} Registration`}
          </button>
        </form>
      </div>
    </div>
  );
};
