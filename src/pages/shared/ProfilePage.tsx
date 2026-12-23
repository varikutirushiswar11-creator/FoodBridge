import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Shield, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { fileComplaint, resetDemoDatabase } from '../../services/foodbridgeService';

export const ProfilePage: React.FC = () => {
  const { user, db, refreshDb, isLiveSupabase } = useAuth();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [donationId, setDonationId] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (!user) return null;

  const donorProf = db.donorProfiles.find((d) => d.user_id === user.id);
  const ngoProf = db.ngoProfiles.find((n) => n.user_id === user.id);
  const volProf = db.volunteerProfiles.find((v) => v.user_id === user.id);

  const handleComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await fileComplaint(user.id, {
        donation_id: donationId || undefined,
        reason,
        description,
      });
      await refreshDb();
      setReason('');
      setDescription('');
      setDonationId('');
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">Profile & Settings</h1>
        <p className="text-sm text-[#68746C]">Manage your account details and report safety concerns.</p>
      </div>

      {/* Account Card */}
      <div className="fb-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F5E9] text-[#075C27] flex items-center justify-center text-xl font-bold">
            {user.full_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#17231B]">{user.full_name}</h2>
            <p className="text-sm text-[#68746C]">{user.email}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E6F5E9] text-[#075C27]">
                {user.role}
              </span>
              <span className="text-xs text-[#68746C]">{user.phone}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Role-specific info */}
      {(donorProf || ngoProf || volProf) && (
        <div className="fb-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#17231B]">
            <User className="w-4 h-4 text-[#168A36]" />
            <span>Role Profile Details</span>
          </div>
          {donorProf && (
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#68746C]">Business Name</span>
                <p className="font-semibold text-[#17231B]">{donorProf.business_name}</p>
              </div>
              <div>
                <span className="text-xs text-[#68746C]">Address</span>
                <p className="font-semibold text-[#17231B]">{donorProf.address}</p>
              </div>
            </div>
          )}
          {ngoProf && (
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#68746C]">Organisation</span>
                <p className="font-semibold text-[#17231B]">{ngoProf.organisation_name}</p>
              </div>
              <div>
                <span className="text-xs text-[#68746C]">Registration #</span>
                <p className="font-semibold text-[#17231B]">{ngoProf.registration_number}</p>
              </div>
            </div>
          )}
          {volProf && (
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#68746C]">Vehicle</span>
                <p className="font-semibold text-[#17231B]">{volProf.vehicle_type}</p>
              </div>
              <div>
                <span className="text-xs text-[#68746C]">Reward Points</span>
                <p className="font-semibold text-[#168A36]">{volProf.reward_points} pts</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Report Food Safety / Complaint */}
      <div className="fb-card p-6">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-[#F5A623]" />
          <h3 className="text-base font-bold text-[#17231B]">Report Issue or Food Safety Concern</h3>
        </div>
        {error && (
          <div className="mb-3 p-3 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs">{error}</div>
        )}
        {submitted && (
          <div className="mb-3 p-3 rounded-xl bg-[#E6F5E9] text-[#075C27] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Your report has been logged for Admin review.</span>
          </div>
        )}
        <form onSubmit={handleComplaint} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Related Donation (Optional)
              </label>
              <select
                value={donationId}
                onChange={(e) => setDonationId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
              >
                <option value="">None / General</option>
                {db.donations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.food_name} ({d.donor_name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">Reason</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Packaging concern, Late pickup"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#17231B] mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide details so our safety team can investigate..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <button type="submit" className="fb-btn-primary px-4 py-2 text-xs">
            Submit Report
          </button>
        </form>
      </div>

      {!isLiveSupabase && (
        <div className="fb-card p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#168A36]" />
            <div>
              <p className="text-sm font-semibold text-[#17231B]">Demo Sandbox Data</p>
              <p className="text-xs text-[#68746C]">
                Reset demo data back to initial sample records.
              </p>
            </div>
          </div>
          <button
            onClick={() => resetDemoDatabase()}
            className="fb-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      )}
    </div>
  );
};
