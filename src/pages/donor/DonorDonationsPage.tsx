import React, { useState } from 'react';
import { Package, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { cancelDonation, updateDonation } from '../../services/foodbridgeService';
import type { Donation } from '../../types';
import { DonationCard } from '../../components/donations/DonationCard';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { TraceabilityPanel } from '../../components/donations/TraceabilityPanel';
import { formatDateTime } from '../../utils/format';

export const DonorDonationsPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const [tab, setTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [selected, setSelected] = useState<Donation | null>(null);
  const [editing, setEditing] = useState<Donation | null>(null);
  const [editName, setEditName] = useState('');
  const [editServings, setEditServings] = useState('');

  const myDonations = db.donations.filter((d) => d.donor_id === user?.id);
  const filtered = myDonations.filter((d) => {
    if (tab === 'ACTIVE') {
      return !['COMPLETED', 'DELIVERED', 'CANCELLED', 'EXPIRED'].includes(d.status);
    }
    if (tab === 'COMPLETED') {
      return ['COMPLETED', 'DELIVERED', 'CANCELLED', 'EXPIRED'].includes(d.status);
    }
    return true;
  });

  const openEdit = (d: Donation) => {
    setEditing(d);
    setEditName(d.food_name);
    setEditServings(String(d.estimated_servings));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !user) return;
    await updateDonation(editing.id, user.id, {
      food_name: editName.trim(),
      estimated_servings: Number(editServings),
    });
    await refreshDb();
    setEditing(null);
  };

  const historyForSelected = selected
    ? db.donationHistory.filter((h) => h.donation_id === selected.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">My Donations</h1>
          <p className="text-sm text-[#68746C]">Manage active posts, edits, and delivery history.</p>
        </div>
        <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-[#E4EBE5]">
          {(['ALL', 'ACTIVE', 'COMPLETED'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t ? 'bg-[#075C27] text-white' : 'text-[#68746C]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No donations in this view"
          description="Donations you create will appear here with real-time status updates."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((don) => (
            <DonationCard
              key={don.id}
              donation={don}
              onSelect={setSelected}
              actionSlot={
                <div className="flex items-center justify-between gap-2">
                  {don.status === 'AVAILABLE' ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEdit(don)}
                        className="text-xs font-semibold text-[#075C27] inline-flex items-center gap-1 hover:underline"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={async () => {
                          if (!user) return;
                          await cancelDonation(don.id, user.id);
                          await refreshDb();
                        }}
                        className="text-xs font-semibold text-[#DC4545] inline-flex items-center gap-1 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Cancel
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-[#68746C]">
                      {don.accepted_ngo_name || 'In workflow'}
                    </span>
                  )}
                  <button
                    onClick={() => setSelected(don)}
                    className="text-xs font-semibold text-[#168A36] hover:underline"
                  >
                    Details
                  </button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {/* Detail & Tracking Modal */}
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
              className="w-full h-44 object-cover rounded-xl"
            />
            <div className="flex items-center justify-between">
              <StatusBadge status={selected.status} size="md" />
              <span className="text-xs text-[#68746C]">
                Prepared {formatDateTime(selected.prepared_at)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 bg-[#F7FAF8] p-3.5 rounded-xl text-xs">
              <div>
                <span className="text-[#68746C]">Quantity</span>
                <p className="font-bold text-[#17231B]">
                  {selected.quantity_kg} kg (~{selected.estimated_servings} servings)
                </p>
              </div>
              <div>
                <span className="text-[#68746C]">Storage</span>
                <p className="font-bold text-[#17231B]">{selected.storage_condition}</p>
              </div>
              {selected.accepted_ngo_name && (
                <div className="col-span-2">
                  <span className="text-[#68746C]">Recipient NGO</span>
                  <p className="font-bold text-[#075C27]">{selected.accepted_ngo_name}</p>
                </div>
              )}
            </div>

            {historyForSelected.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-[#17231B] uppercase tracking-wider mb-2">
                  Status Timeline
                </h4>
                <div className="space-y-2">
                  {historyForSelected.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-xs border-l-2 border-[#168A36] pl-3 py-0.5">
                      <span className="font-medium text-[#17231B]">
                        {h.new_status.replace(/_/g, ' ')} {h.note ? `— ${h.note}` : ''}
                      </span>
                      <span className="text-[#68746C]">{formatDateTime(h.created_at)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <TraceabilityPanel donation={selected} />
          </div>
        )}
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Donation"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Food Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Estimated Servings</label>
            <input
              type="number"
              required
              min="1"
              value={editServings}
              onChange={(e) => setEditServings(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="fb-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="fb-btn-primary px-4 py-2 text-xs">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
