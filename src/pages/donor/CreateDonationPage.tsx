import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { classifyFoodImage } from '../../services/aiService';
import { createDonation } from '../../services/foodbridgeService';
import type { AiClassificationResult, FoodCategory, StorageCondition } from '../../types';

const CATEGORIES: FoodCategory[] = [
  'Cooked Meals',
  'Rice',
  'Vegetables',
  'Fruits',
  'Bakery',
  'Packaged Food',
  'Other',
];

const STORAGE_CONDITIONS: StorageCondition[] = [
  'Hot / Freshly Cooked',
  'Room Temperature',
  'Refrigerated (2-8°C)',
  'Frozen (-18°C)',
];

const DEFAULT_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

export const CreateDonationPage: React.FC = () => {
  const { user, db } = useAuth();
  const navigate = useNavigate();
  const donorProfile = db.donorProfiles.find((d) => d.user_id === user?.id);

  const nowLocal = new Date(Date.now() - 30 * 60000).toISOString().slice(0, 16);
  const untilLocal = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16);

  const [imagePreview, setImagePreview] = useState<string>(DEFAULT_FOOD_IMAGE);
  const [aiResult, setAiResult] = useState<AiClassificationResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('Cooked Meals');
  const [quantityKg, setQuantityKg] = useState('10');
  const [estimatedServings, setEstimatedServings] = useState('25');
  const [preparedAt, setPreparedAt] = useState(nowLocal);
  const [availableUntil, setAvailableUntil] = useState(untilLocal);
  const [storageCondition, setStorageCondition] = useState<StorageCondition>('Hot / Freshly Cooked');
  const [pickupAddress, setPickupAddress] = useState(donorProfile?.address || '');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [safetyAck, setSafetyAck] = useState(false);

  const [error, setError] = useState('');
  const [createdId, setCreatedId] = useState<string | null>(null);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image size must be under 8 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setAnalyzing(true);
    try {
      const result = await classifyFoodImage(file);
      setAiResult(result);
      setFoodCategory(result.suggested_category);
      if (!foodName.trim()) {
        setFoodName(result.suggested_name);
      }
      setEstimatedServings(String(result.estimated_servings));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    if (new Date(availableUntil) <= new Date(preparedAt)) {
      setError('"Available until" must be later than food preparation time.');
      return;
    }
    if (new Date(availableUntil) <= new Date()) {
      setError('Availability window must be in the future.');
      return;
    }
    if (!safetyAck) {
      setError('Please confirm the food safety & hygiene declaration.');
      return;
    }

    const created = createDonation(user.id, {
      food_name: foodName.trim(),
      food_category: foodCategory,
      quantity_kg: Number(quantityKg),
      estimated_servings: Number(estimatedServings),
      prepared_at: new Date(preparedAt).toISOString(),
      available_until: new Date(availableUntil).toISOString(),
      storage_condition: storageCondition,
      pickup_address: pickupAddress.trim(),
      pickup_latitude: donorProfile?.latitude || 12.9784,
      pickup_longitude: donorProfile?.longitude || 77.6408,
      special_instructions: specialInstructions.trim() || undefined,
      contact_phone: contactPhone.trim(),
      image_url: imagePreview,
      ai_suggested_category: aiResult?.suggested_category,
      ai_suggested_name: aiResult?.suggested_name,
      ai_confidence: aiResult?.confidence,
      safety_acknowledged: safetyAck,
    });

    setCreatedId(created.id);
  };

  if (createdId) {
    return (
      <div className="max-w-lg mx-auto fb-card p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#E6F5E9] text-[#168A36] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h1 className="text-2xl font-bold text-[#17231B]">Donation Published!</h1>
        <p className="text-sm text-[#68746C]">
          Verified NGOs nearby have been notified about <strong>{foodName}</strong> ({estimatedServings} servings).
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={() => navigate('/donor/donations')}
            className="fb-btn-primary px-5 py-2.5 text-sm"
          >
            Track Donation
          </button>
          <button
            onClick={() => {
              setCreatedId(null);
              setFoodName('');
              setAiResult(null);
              setSafetyAck(false);
            }}
            className="fb-btn-secondary px-5 py-2.5 text-sm"
          >
            Post Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">Create Food Donation</h1>
        <p className="text-sm text-[#68746C]">
          Upload a photo for AI category & serving suggestions, then verify all safety details.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Upload Food Image + AI Recognition */}
        <div className="fb-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17231B]">1. Food Photo & AI Recognition</h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#168A36] bg-[#E6F5E9] px-2.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> AI Assisted
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="relative h-48 rounded-xl overflow-hidden border border-[#E4EBE5] bg-[#F7FAF8]">
              <img src={imagePreview} alt="Food preview" className="w-full h-full object-cover" />
              {analyzing && (
                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white text-xs gap-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Analyzing food image...</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="fb-btn-secondary px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>Upload Food Photo (JPG/PNG/WebP)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>

              {aiResult && (
                <div className="p-3 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-[#075C27]">
                    <span>AI Suggestion ({Math.round(aiResult.confidence * 100)}% conf.)</span>
                    <span className="text-[10px] uppercase">{aiResult.source}</span>
                  </div>
                  <p className="text-[#17231B]">
                    Category: <strong>{aiResult.suggested_category}</strong> · ~{aiResult.estimated_servings} servings
                  </p>
                  <p className="text-[11px] text-[#68746C]">{aiResult.safety_disclaimer}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Food Details */}
        <div className="fb-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#17231B]">2. Food & Quantity Details</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">Food Name *</label>
              <input
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Vegetable Biryani & Raita"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] focus:outline-none focus:border-[#168A36]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">Food Category *</label>
              <select
                value={foodCategory}
                onChange={(e) => setFoodCategory(e.target.value as FoodCategory)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] bg-white focus:outline-none focus:border-[#168A36]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">Quantity (kg) *</label>
              <input
                type="number"
                required
                min="0.5"
                step="0.5"
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Estimated Servings *
              </label>
              <input
                type="number"
                required
                min="1"
                value={estimatedServings}
                onChange={(e) => setEstimatedServings(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Food Preparation Time *
              </label>
              <input
                type="datetime-local"
                required
                value={preparedAt}
                onChange={(e) => setPreparedAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Available Until *
              </label>
              <input
                type="datetime-local"
                required
                value={availableUntil}
                onChange={(e) => setAvailableUntil(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Storage Condition *
              </label>
              <select
                value={storageCondition}
                onChange={(e) => setStorageCondition(e.target.value as StorageCondition)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5] bg-white"
              >
                {STORAGE_CONDITIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 3. Pickup & Safety */}
        <div className="fb-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#17231B]">3. Pickup Logistics & Food Safety</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Pickup Address *
              </label>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Contact Phone *
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Special Instructions
              </label>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Service entrance, bring containers"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFF5E5] border border-[#F5D8A0] cursor-pointer">
            <input
              type="checkbox"
              checked={safetyAck}
              onChange={(e) => setSafetyAck(e.target.checked)}
              className="mt-0.5 accent-[#075C27]"
            />
            <span className="text-xs text-[#17231B] leading-relaxed">
              <strong className="inline-flex items-center gap-1 text-[#B87300]">
                <ShieldAlert className="w-3.5 h-3.5" /> Food Safety Declaration:
              </strong>{' '}
              I confirm this food is hygienically prepared, unspoiled, and safe for human
              consumption. AI suggestions do not guarantee food safety.
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/donor')}
            className="fb-btn-secondary px-5 py-2.5 text-sm"
          >
            Cancel
          </button>
          <button type="submit" className="fb-btn-primary px-6 py-2.5 text-sm">
            Publish Donation
          </button>
        </div>
      </form>
    </div>
  );
};
