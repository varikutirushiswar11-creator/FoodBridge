import React, { useState } from 'react';
import { Package, Search } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const DonationsPage: React.FC = () => {
  const { state } = useAdminAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = state.donations.filter((d) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    if (
      search.trim() &&
      !d.food_name.toLowerCase().includes(search.toLowerCase()) &&
      !(d.donor_name || '').toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">Donations Registry</h1>
        <p className="text-xs sm:text-sm text-[#5E6B62]">
          Complete database record of all food donations across FoodBridge.
        </p>
      </div>

      <div className="cc-card p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5E6B62] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by food or donor..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[#E2EAE4]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-[#E2EAE4] bg-white"
        >
          <option value="ALL">All Statuses</option>
          {[
            'AVAILABLE',
            'ACCEPTED',
            'VOLUNTEER_ASSIGNED',
            'PICKED_UP',
            'COMPLETED',
            'CANCELLED',
            'EXPIRED',
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No donations found"
          description="Donations created in the main FoodBridge app will appear here."
        />
      ) : (
        <div className="cc-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#E2EAE4] text-[#5E6B62] uppercase">
              <tr>
                <th className="px-4 py-3">Food</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Donor</th>
                <th className="px-4 py-3">NGO</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAE4]">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-[#F6FAF7]">
                  <td className="px-4 py-3 font-bold text-[#17231B]">{d.food_name}</td>
                  <td className="px-4 py-3">{d.food_category}</td>
                  <td className="px-4 py-3">{d.donor_name}</td>
                  <td className="px-4 py-3 text-[#5E6B62]">{d.accepted_ngo_name || '—'}</td>
                  <td className="px-4 py-3">
                    {d.quantity_kg} kg ({d.estimated_servings} meals)
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
