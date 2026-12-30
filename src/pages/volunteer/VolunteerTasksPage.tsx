import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Truck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  acceptVolunteerTask,
  advanceVolunteerTaskStatus,
  cancelVolunteerTask,
  updateLiveLocation,
  verifyDeliveryOtp,
} from '../../services/foodbridgeService';
import { DeliveryMap } from '../../components/maps/DeliveryMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import {
  calculateDistanceKm,
  estimateTravelMinutes,
  getGoogleMapsViewUrl,
  getNavigationUrl,
} from '../../utils/geo';

export const VolunteerTasksPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const activeTask = db.volunteerTasks.find(
    (t) => t.volunteer_id === user?.id && !['DELIVERED', 'CANCELLED'].includes(t.status)
  );
  const activeDonation = activeTask
    ? db.donations.find((d) => d.id === activeTask.donation_id)
    : undefined;

  const availableDonations = db.donations.filter((d) => d.status === 'ACCEPTED');

  const requestGeolocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setUserCoords({ lat, lng });
        if (user) void updateLiveLocation(user.id, 'VOLUNTEER', lat, lng);
      },
      () => {
        setGeoError('Location permission denied. Using pickup/delivery coordinates on map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Realtime GPS watchPosition when volunteer has an active delivery task
  useEffect(() => {
    if (!activeTask || !user || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setUserCoords({ lat, lng });
        void updateLiveLocation(user.id, 'VOLUNTEER', lat, lng);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeTask?.id, user?.id]);

  const handleAcceptTask = async (donationId: string) => {
    if (!user) return;
    const don = db.donations.find((d) => d.id === donationId);
    if (!don) return;
    setFeedback(null);
    try {
      await acceptVolunteerTask(don, user.id);
      await refreshDb();
      setFeedback({ type: 'ok', msg: 'Task assigned! Navigate to the donor for pickup.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to accept task.',
      });
    }
  };

  const handleAdvance = async (nextStatus: 'EN_ROUTE_PICKUP' | 'PICKED_UP' | 'EN_ROUTE_DELIVERY') => {
    if (!activeTask || !user) return;
    setFeedback(null);
    try {
      const res = await advanceVolunteerTaskStatus(activeTask.id, activeTask.donation_id, user.id, nextStatus);
      await refreshDb();
      if (res.generatedOtp) {
        setFeedback({
          type: 'ok',
          msg: 'Pickup confirmed! Delivery OTP has been generated and sent to the NGO.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to update status.',
      });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask || !user) return;
    setFeedback(null);
    try {
      await verifyDeliveryOtp(activeTask.id, user.id, otpInput);
      await refreshDb();
      setOtpInput('');
      setFeedback({
        type: 'ok',
        msg: 'OTP verified! Delivery completed and +50 reward points awarded.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'OTP verification failed.',
      });
    }
  };

  const handleReleaseTask = async () => {
    if (!activeTask || !user) return;
    setFeedback(null);
    try {
      await cancelVolunteerTask(activeTask.id, user.id, 'Released by volunteer for reassignment');
      await refreshDb();
      setFeedback({ type: 'ok', msg: 'Task released. Donation is available for reassignment.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to release task.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">Pickup & Delivery Tasks</h1>
          <p className="text-sm text-[#68746C]">
            Accept nearby food rescues, navigate via OpenStreetMap, and verify delivery with OTP.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {userCoords && (
            <a
              href={getGoogleMapsViewUrl(userCoords.lat, userCoords.lng)}
              target="_blank"
              rel="noreferrer"
              className="fb-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5 text-[#075C27]"
            >
              <span>Share in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            onClick={requestGeolocation}
            className="fb-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <LocateFixed className="w-4 h-4" />
            <span>{userCoords ? 'Live GPS Sharing Active' : 'Share Live Location'}</span>
          </button>
        </div>
      </div>

      {geoError && (
        <div className="p-3 rounded-xl bg-[#FFF5E5] text-[#B87300] text-xs">{geoError}</div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#E6F5E9] text-[#075C27]'
              : 'bg-[#FDECEC] text-[#DC4545]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Active Task Workflow */}
      {activeTask && activeDonation && (
        <div className="fb-card p-5 space-y-5 border-2 border-[#168A36]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[#168A36] uppercase tracking-wider">
                Active Delivery Task
              </span>
              <h2 className="text-lg font-bold text-[#17231B] mt-0.5">
                {activeDonation.food_name} ({activeDonation.quantity_kg} kg)
              </h2>
            </div>
            <StatusBadge status={activeTask.status} size="md" />
          </div>

          <DeliveryMap
            pickup={{
              lat: activeDonation.pickup_latitude,
              lng: activeDonation.pickup_longitude,
              label: activeDonation.donor_name,
            }}
            delivery={{
              lat: activeDonation.accepted_ngo_lat || 16.5193,
              lng: activeDonation.accepted_ngo_lng || 80.6305,
              label: activeDonation.accepted_ngo_name || 'NGO',
            }}
            volunteer={
              userCoords ? { lat: userCoords.lat, lng: userCoords.lng, label: 'Your GPS' } : undefined
            }
          />

          <div className="grid sm:grid-cols-2 gap-3 text-xs bg-[#F7FAF8] p-4 rounded-xl">
            <div>
              <p className="text-[#68746C] font-semibold">PICKUP FROM (DONOR)</p>
              <p className="font-bold text-[#17231B] mt-0.5">{activeDonation.donor_name}</p>
              <p className="text-[#68746C]">{activeDonation.pickup_address}</p>
              <a
                href={getNavigationUrl(
                  activeDonation.pickup_latitude,
                  activeDonation.pickup_longitude,
                  'google'
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#168A36] font-semibold mt-1.5 hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" /> Navigate to Donor (Google Maps)
              </a>
            </div>
            <div>
              <p className="text-[#68746C] font-semibold">DELIVER TO (NGO)</p>
              <p className="font-bold text-[#17231B] mt-0.5">{activeDonation.accepted_ngo_name}</p>
              <p className="text-[#68746C]">{activeDonation.accepted_ngo_address}</p>
              <a
                href={getNavigationUrl(
                  activeDonation.accepted_ngo_lat || 16.5193,
                  activeDonation.accepted_ngo_lng || 80.6305,
                  'google'
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#168A36] font-semibold mt-1.5 hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" /> Navigate to NGO (Google Maps)
              </a>
            </div>
          </div>

          {/* Step-by-step action buttons */}
          <div className="flex flex-wrap gap-3">
            {activeTask.status === 'ASSIGNED' && (
              <button
                onClick={() => handleAdvance('EN_ROUTE_PICKUP')}
                className="fb-btn-primary px-5 py-2.5 text-sm"
              >
                Start Pickup Navigation
              </button>
            )}
            {(activeTask.status === 'ASSIGNED' || activeTask.status === 'EN_ROUTE_PICKUP') && (
              <button
                type="button"
                onClick={handleReleaseTask}
                className="fb-btn-secondary px-4 py-2.5 text-sm text-[#DC4545] border-[#F6C8C8]"
              >
                Release Task
              </button>
            )}
            {(activeTask.status === 'ASSIGNED' || activeTask.status === 'EN_ROUTE_PICKUP') && (
              <button
                onClick={() => handleAdvance('PICKED_UP')}
                className="fb-btn-primary px-5 py-2.5 text-sm"
              >
                Confirm Food Picked Up
              </button>
            )}
          </div>

          {/* OTP Verification Form once picked up */}
          {(activeTask.status === 'PICKED_UP' || activeTask.status === 'EN_ROUTE_DELIVERY') && (
            <form
              onSubmit={handleVerifyOtp}
              className="p-4 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#075C27]">
                <KeyRound className="w-4 h-4" />
                <span>Enter 6-Digit Delivery OTP from NGO</span>
              </div>
              <p className="text-xs text-[#68746C]">
                Ask the NGO recipient to share the OTP from their Accepted Donations screen or
                Notifications.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-[#CBE7D1] bg-white tracking-widest font-bold"
                />
                <button type="submit" className="fb-btn-primary px-5 py-2 text-sm">
                  Verify & Complete
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Available Tasks List */}
      <div>
        <h2 className="text-lg font-bold text-[#17231B] mb-3">
          Available Pickup Tasks ({availableDonations.length})
        </h2>

        {availableDonations.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No pickup tasks assigned yet."
            description="When a verified NGO accepts a donation, it will appear here for volunteer pickup."
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {availableDonations.map((don) => {
              const dist = calculateDistanceKm(
                don.pickup_latitude,
                don.pickup_longitude,
                don.accepted_ngo_lat || 16.5193,
                don.accepted_ngo_lng || 80.6305
              );
              const mins = estimateTravelMinutes(dist);
              return (
                <div key={don.id} className="fb-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <StatusBadge status={don.status} />
                      <span className="text-xs font-semibold text-[#168A36]">
                        {dist} km · ~{mins} min
                      </span>
                    </div>
                    <h3 className="font-bold text-[#17231B] text-base">{don.food_name}</h3>
                    <div className="text-xs text-[#68746C] space-y-1">
                      <p className="flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-[#168A36]" />
                        <span>
                          {don.quantity_kg} kg (~{don.estimated_servings} servings)
                        </span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#168A36] shrink-0 mt-0.5" />
                        <span>
                          <strong>Pickup:</strong> {don.donor_name} ({don.pickup_address})
                        </span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#075C27] shrink-0 mt-0.5" />
                        <span>
                          <strong>Deliver:</strong> {don.accepted_ngo_name} (
                          {don.accepted_ngo_address})
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAcceptTask(don.id)}
                    disabled={Boolean(activeTask)}
                    className="fb-btn-primary w-full py-2.5 text-xs"
                  >
                    {activeTask ? 'Complete Active Task First' : 'Accept Pickup Task'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
