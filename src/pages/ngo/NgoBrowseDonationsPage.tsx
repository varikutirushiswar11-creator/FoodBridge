import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { acceptDonationTransactional } from '../../services/foodbridgeService';
import { scoreDonationForNgo } from '../../services/distributionService';
import type { Donation, FoodCategory } from '../../types';
import { DonationCard } from '../../components/donations/DonationCard';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDateTime, isExpired } from '../../utils/format';

const CATEGORIES: ('ALL' | FoodCategory)[] = [
  'ALL',
  'Cooked Meals',
  'Biryani',
  'Rice',
  'Curries',
  'Vegetables',
  'Fruits',
  'Bakery',
  'Snacks',
  'Packaged Food',
  'Other',
];

export const NgoBrowseDonationsPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const ngoProfile = db.ngoProfiles.find((n) => n.user_id === user?.id);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | FoodCategory>('ALL');
  const [maxDistance, setMaxDistance] = useState<number>(50);
  const [sortBy, setSortBy] = useState<'best_match' | 'nearest' | 'newest'>('best_match');
  const [selected, setSelected] = useState<Donation | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const enriched = useMemo(() => {
    return db.donations
      .filter((d) => d.status === 'AVAILABLE' && !isExpired(d.available_until))
      .map((d) => {
        const match = scoreDonationForNgo(d, ngoProfile, db.volunteerProfiles);
        return {
          donation: d,
          distance: match.distanceKm,
          match,
        };
      })
      .filter(({ donation, distance }) => {
        if (category !== 'ALL' && donation.food_category !== category) return false;
        if (distance > maxDistance) return false;
        if (
          search.trim() &&
          !donation.food_name.toLowerCase().includes(search.toLowerCase()) &&
          !donation.donor_name.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'best_match') return b.match.totalScore - a.match.totalScore;
        if (sortBy === 'nearest') return a.distance - b.distance;
        return new Date(b.donation.created_at).getTime() - new Date(a.donation.created_at).getTime();
      });
  }, [db.donations, db.volunteerProfiles, ngoProfile, category, maxDistance, search, sortBy]);

  const handleAccept = async (donationId: string) => {
    if (!user) return;
    setFeedback(null);
    try {
      await acceptDonationTransactional(donationId, user.id);
      await refreshDb();
      setSelected(null);
      setFeedback({
        type: 'ok',
        msg: 'Donation accepted and reserved! Volunteers have been notified for pickup.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to accept donation.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">Browse Available Donations</h1>
        <p className="text-sm text-[#68746C]">
          Search and filter surplus food donations near your organisation.
        </p>
      </div>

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

      {/* Filters */}
      <div className="fb-card p-4 grid sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-[#68746C] absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search food name or donor..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E4EBE5]"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as 'ALL' | FoodCategory)}
          aria-label="Filter by food category"
          className="px-3 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'All Categories' : c}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={maxDistance}
            onChange={(e) => setMaxDistance(Number(e.target.value))}
            className="w-1/2 px-2.5 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
          >
            <option value={5}>≤ 5 km</option>
            <option value={15}>≤ 15 km</option>
            <option value={50}>≤ 50 km</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'best_match' | 'nearest' | 'newest')}
            className="w-1/2 px-2.5 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
          >
            <option value="best_match">Best Match</option>
            <option value="nearest">Nearest</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {enriched.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No food donations are currently available nearby."
          description="Try expanding your distance filter or check back when donors post new surplus food."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {enriched.map(({ donation, distance, match }) => (
            <DonationCard
              key={donation.id}
              donation={donation}
              distanceKm={distance}
              onSelect={setSelected}
              actionSlot={
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#075C27] bg-[#E6F5E9] px-2 py-0.5 rounded-full">
                      {match.matchLabel} ({match.totalScore}/100)
                    </span>
                    <span className="text-[#68746C]">
                      {match.warnings[0] || 'Storage & capacity fit'}
                    </span>
                  </div>
                  <button
                    onClick={() => setSelected(donation)}
                    className="fb-btn-primary w-full py-2 text-xs"
                  >
                    View & Accept
                  </button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {/* Donation Detail & Accept Modal */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.food_name || 'Donation Details'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <img
              src={selected.image_url}
              alt={selected.food_name}
              className="w-full h-48 object-cover rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3 bg-[#F7FAF8] p-3.5 rounded-xl text-xs">
              <div>
                <span className="text-[#68746C]">Donor</span>
                <p className="font-bold text-[#17231B]">{selected.donor_name}</p>
              </div>
              <div>
                <span className="text-[#68746C]">Quantity & Servings</span>
                <p className="font-bold text-[#17231B]">
                  {selected.quantity_kg} kg (~{selected.estimated_servings} meals)
                </p>
              </div>
              <div>
                <span className="text-[#68746C]">Prepared At</span>
                <p className="font-semibold text-[#17231B]">
                  {formatDateTime(selected.prepared_at)}
                </p>
              </div>
              <div>
                <span className="text-[#68746C]">Available Until</span>
                <p className="font-semibold text-[#17231B]">
                  {formatDateTime(selected.available_until)}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-[#68746C]">Storage & Pickup Address</span>
                <p className="font-semibold text-[#17231B]">
                  {selected.storage_condition} — {selected.pickup_address}
                </p>
              </div>
              {selected.special_instructions && (
                <div className="col-span-2">
                  <span className="text-[#68746C]">Special Instructions</span>
                  <p className="text-[#17231B]">{selected.special_instructions}</p>
                </div>
              )}
            </div>

            {ngoProfile?.verification_status !== 'VERIFIED' && (
              <p className="text-xs text-[#DC4545] bg-[#FDECEC] p-3 rounded-xl">
                Your NGO must be VERIFIED by an Admin before accepting donations.
              </p>
            )}

            <button
              onClick={() => handleAccept(selected.id)}
              disabled={ngoProfile?.verification_status !== 'VERIFIED'}
              className="fb-btn-primary w-full py-2.5 text-sm"
            >
              Accept Donation
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
