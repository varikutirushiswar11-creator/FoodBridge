import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { classifyFoodImage } from '../../services/aiService';
import { createDonation, updateLiveLocation } from '../../services/foodbridgeService';
import { getGoogleMapsViewUrl, parseGoogleMapsCoordinates } from '../../utils/geo';
import type { AiClassificationResult, FoodCategory, StorageCondition } from '../../types';

const CATEGORIES: FoodCategory[] = [
  'Rice',
  'Biryani',
  'Curries',
  'Cooked Meals',
  'Vegetables',
  'Fruits',
  'Bakery',
  'Snacks',
  'Packaged Food',
  'Other',
];

const STORAGE_CONDITIONS: StorageCondition[] = [
  'Hot / Freshly Cooked',
  'Room Temperature',
  'Refrigerated (2-8°C)',
  'Frozen (-18°C)',
];

function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CreateDonationPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const navigate = useNavigate();
  const donorProfile = db.donorProfiles.find((d) => d.user_id === user?.id);

  const [nowLocal] = useState(() => toLocalDateTimeInput(Date.now() - 30 * 60000));
  const [untilLocal] = useState(() => toLocalDateTimeInput(Date.now() + 4 * 3600000));

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [aiResult, setAiResult] = useState<AiClassificationResult | null>(null);
  const [aiError, setAiError] = useState<string>('');
  const [aiConfirmed, setAiConfirmed] = useState<boolean>(false);
  const [analyzing, setAnalyzing] = useState(false);

  const uploadSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const foodNameInputRef = useRef<HTMLInputElement>(null);

  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('Rice');
  const [quantityKg, setQuantityKg] = useState('10');
  const [estimatedServings, setEstimatedServings] = useState('25');
  const [preparedAt, setPreparedAt] = useState(nowLocal);
  const [availableUntil, setAvailableUntil] = useState(untilLocal);
  const [storageCondition, setStorageCondition] = useState<StorageCondition>('Hot / Freshly Cooked');
  const [pickupAddress, setPickupAddress] = useState(donorProfile?.address || '');
  const [pickupLat, setPickupLat] = useState<number>(donorProfile?.latitude || 16.5062);
  const [pickupLng, setPickupLng] = useState<number>(donorProfile?.longitude || 80.648);
  const [mapsLinkInput, setMapsLinkInput] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNote, setGpsNote] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [safetyAck, setSafetyAck] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

    // Cancel any in-flight AI request to prevent stale responses
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++uploadSeqRef.current;

    setError('');
    setAiError('');
    setAiResult(null);
    setAiConfirmed(false);
    setImageFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (seq === uploadSeqRef.current && typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setAnalyzing(true);
    try {
      const result = await classifyFoodImage(file, controller.signal);
      if (seq !== uploadSeqRef.current) return; // Stale upload guard
      setAiResult(result);

      if (result.is_food && result.classification === 'FOOD_DETECTED') {
        if (result.food_category) setFoodCategory(result.food_category);
        if (result.food_name) setFoodName(result.food_name);
      }
    } catch (err) {
      if (seq !== uploadSeqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAiError(err instanceof Error ? err.message : 'AI image recognition unavailable.');
    } finally {
      if (seq === uploadSeqRef.current) {
        setAnalyzing(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    if (!imageFile || !imagePreview) {
      setError('Please upload a clear photograph of the actual food donation.');
      return;
    }
    if (aiResult && !aiResult.is_food && aiResult.classification === 'NON_FOOD_IMAGE') {
      setError(
        'The uploaded image was flagged as non-food. Please upload a real food photograph.'
      );
      return;
    }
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

    setSubmitting(true);
    try {
      const created = await createDonation(
        user.id,
        {
          food_name: foodName.trim(),
          food_category: foodCategory,
          quantity_kg: Number(quantityKg),
          estimated_servings: Number(estimatedServings),
          prepared_at: new Date(preparedAt).toISOString(),
          available_until: new Date(availableUntil).toISOString(),
          storage_condition: storageCondition,
          pickup_address: pickupAddress.trim(),
          pickup_latitude: pickupLat,
          pickup_longitude: pickupLng,
          special_instructions: specialInstructions.trim() || undefined,
          contact_phone: contactPhone.trim(),
          image_url: imagePreview,
          ai_classification: aiResult?.classification,
          ai_suggested_category: aiResult?.food_category,
          ai_suggested_name: aiResult?.food_name,
          ai_confidence: aiResult?.recognition_confidence ?? null,
          ai_image_quality: aiResult?.image_quality,
          ai_visible_observations: aiResult?.visible_observations,
          safety_acknowledged: safetyAck,
        },
        imageFile
      );
      await refreshDb();
      setCreatedId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save donation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdId) {
    return (
      <div className="max-w-lg mx-auto fb-card p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#E6F5E9] text-[#168A36] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h1 className="text-2xl font-bold text-[#17231B]">Donation Published!</h1>
        <p className="text-sm text-[#68746C]">
          Verified NGOs nearby can now view and accept <strong>{foodName}</strong> ({estimatedServings}{' '}
          servings).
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
              setImageFile(null);
              setImagePreview('');
              setAiResult(null);
              setAiConfirmed(false);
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
          Upload an actual food photograph for two-stage AI validation, then verify all safety
          details.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDECEC] text-[#DC4545] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Upload Food Image + Two-Stage AI Validation */}
        <div className="fb-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17231B]">
              1. Food Photo & AI Food Recognition
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#168A36] bg-[#E6F5E9] px-2.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> Two-Stage AI Validation
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 items-start">
            <div className="relative h-48 rounded-xl overflow-hidden border border-dashed border-[#CBE7D1] bg-[#F7FAF8] flex items-center justify-center">
              {imagePreview ? (
                <img src={imagePreview} alt="Uploaded food" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center p-4 text-xs text-[#68746C]">
                  <Camera className="w-8 h-8 text-[#168A36] mx-auto mb-2" />
                  <p className="font-medium text-[#17231B]">No photograph uploaded yet</p>
                  <p className="mt-0.5">Upload a clear photo of the food donation</p>
                </div>
              )}
              {analyzing && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-white text-xs gap-2">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Validating image & identifying food...</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="fb-btn-secondary px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>{imagePreview ? 'Change Food Photo' : 'Upload Food Photo (JPG/PNG/WebP)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>

              {aiError && (
                <div className="p-3 rounded-xl bg-[#FFF5E5] border border-[#F5D8A0] text-xs text-[#B87300]">
                  {aiError} You can still enter food details manually below.
                </div>
              )}

              {/* Stage 1 Rejection UI */}
              {aiResult && !aiResult.is_food && (
                <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-[#DC4545]">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {aiResult.classification === 'NON_FOOD_IMAGE'
                        ? 'Food Not Detected'
                        : 'Unclear / Low Quality Image'}
                    </span>
                  </div>
                  <p className="text-[#17231B]">
                    {aiResult.message ||
                      'The uploaded image does not appear to contain identifiable food. Please upload a clear photograph of the actual food donation.'}
                  </p>
                  {aiResult.visible_observations.length > 0 && (
                    <p className="text-[11px] text-[#68746C]">
                      AI saw: {aiResult.visible_observations.slice(0, 3).join(', ')}
                    </p>
                  )}
                  <p className="text-[11px] text-[#68746C]">
                    Image quality: <strong>{aiResult.image_quality}</strong>
                  </p>
                </div>
              )}

              {/* Stage 2 Identification UI */}
              {aiResult && aiResult.is_food && (
                <div className="p-3.5 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold text-[#075C27]">
                    <span>AI Food Recognition</span>
                    <span>Quality: {aiResult.image_quality}</span>
                  </div>
                  <div className="space-y-1 text-[#17231B]">
                    <p>
                      Suggested food: <strong>{aiResult.food_name}</strong>
                    </p>
                    <p>
                      Suggested category: <strong>{aiResult.food_category}</strong>
                    </p>
                    {aiResult.recognition_confidence !== null && (
                      <p>
                        Recognition confidence:{' '}
                        <strong>{Math.round(aiResult.recognition_confidence * 100)}%</strong>
                      </p>
                    )}
                    {aiResult.visible_observations.length > 0 && (
                      <p>
                        Visible observations:{' '}
                        <span className="text-[#68746C]">
                          {aiResult.visible_observations.join(', ')}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setAiConfirmed(true)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                        aiConfirmed
                          ? 'bg-[#075C27] text-white'
                          : 'bg-white text-[#075C27] border border-[#CBE7D1]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {aiConfirmed ? 'Details Confirmed' : 'Confirm Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiConfirmed(false);
                        foodNameInputRef.current?.focus();
                      }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-[#17231B] border border-[#E4EBE5] inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Details
                    </button>
                  </div>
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
                ref={foodNameInputRef}
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Veg Biryani & Raita"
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

            {/* Live GPS & Google Maps Location Share */}
            <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#F7FAF8] border border-[#E4EBE5] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231B]">
                  <MapPin className="w-4 h-4 text-[#168A36]" />
                  <span>
                    Exact Pickup Coordinates: {pickupLat.toFixed(5)}, {pickupLng.toFixed(5)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={gpsLoading}
                    onClick={() => {
                      if (!navigator.geolocation) {
                        setGpsNote('GPS not supported on this browser.');
                        return;
                      }
                      setGpsLoading(true);
                      setGpsNote('');
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          const lat = Number(pos.coords.latitude.toFixed(6));
                          const lng = Number(pos.coords.longitude.toFixed(6));
                          setPickupLat(lat);
                          setPickupLng(lng);
                          setGpsNote(`Live GPS locked (${lat}, ${lng})`);
                          setGpsLoading(false);
                          if (user) void updateLiveLocation(user.id, 'DONOR', lat, lng);
                        },
                        () => {
                          setGpsNote('GPS permission denied. Paste a Google Maps link below instead.');
                          setGpsLoading(false);
                        },
                        { enableHighAccuracy: true, timeout: 10000 }
                      );
                    }}
                    className="fb-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <LocateFixed className="w-3.5 h-3.5 text-[#168A36]" />
                    <span>{gpsLoading ? 'Locating...' : 'Use My Live GPS'}</span>
                  </button>
                  <a
                    href={getGoogleMapsViewUrl(pickupLat, pickupLng)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#168A36] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Verify on Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
              <div>
                <input
                  type="text"
                  value={mapsLinkInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMapsLinkInput(val);
                    const parsed = parseGoogleMapsCoordinates(val);
                    if (parsed) {
                      setPickupLat(parsed.lat);
                      setPickupLng(parsed.lng);
                      setGpsNote(`Google Maps coordinates extracted (${parsed.lat}, ${parsed.lng})`);
                      if (user) void updateLiveLocation(user.id, 'DONOR', parsed.lat, parsed.lng);
                    }
                  }}
                  placeholder="Optional: Paste Google Maps link or '16.5062, 80.6480'"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E4EBE5] bg-white"
                />
              </div>
              {gpsNote && <p className="text-[11px] text-[#075C27] font-medium">{gpsNote}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Contact Phone *
              </label>
              <input
                type="tel"
                required
                pattern="[0-9+\-\s()]{10,16}"
                title="Enter a valid 10-digit mobile number"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17231B] mb-1">
                Special Instructions / Handling Info
              </label>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Allergen info, sealed trays, service gate"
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
                <ShieldAlert className="w-3.5 h-3.5" /> Food Safety Notice:
              </strong>{' '}
              AI recognition does not certify food safety. All donated food must be inspected and
              approved by responsible people before distribution.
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
          <button type="submit" disabled={submitting} className="fb-btn-primary px-6 py-2.5 text-sm">
            {submitting ? 'Publishing...' : 'Publish Donation'}
          </button>
        </div>
      </form>
    </div>
  );
};
