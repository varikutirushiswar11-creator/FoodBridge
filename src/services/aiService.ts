import type { AiClassificationResult, FoodCategory } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { classifyWithPwaAi } from './pwaFoodAi';

const AI_SERVICE_URL = import.meta.env.VITE_AI_SERVICE_URL as string | undefined;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15000;

const VALID_CLASSIFICATIONS = new Set([
  'FOOD_DETECTED',
  'NON_FOOD_IMAGE',
  'UNCLEAR_IMAGE',
  'LOW_QUALITY_IMAGE',
]);

const VALID_CATEGORIES = new Set<FoodCategory>([
  'Rice',
  'Biryani',
  'Curries',
  'Vegetables',
  'Fruits',
  'Bakery',
  'Snacks',
  'Packaged Food',
  'Cooked Meals',
  'Other',
]);

export function validateAiResponse(raw: unknown): AiClassificationResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Malformed AI response: expected JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.is_food !== 'boolean') {
    throw new Error('Malformed AI response: missing boolean is_food.');
  }
  if (typeof obj.classification !== 'string' || !VALID_CLASSIFICATIONS.has(obj.classification)) {
    throw new Error('Malformed AI response: invalid classification.');
  }
  if (!['GOOD', 'UNCLEAR', 'LOW_QUALITY'].includes(String(obj.image_quality))) {
    throw new Error('Malformed AI response: invalid image_quality.');
  }

  const classification = obj.classification as AiClassificationResult['classification'];

  if (classification !== 'FOOD_DETECTED' || !obj.is_food) {
    return {
      is_food: false,
      classification: classification === 'FOOD_DETECTED' ? 'NON_FOOD_IMAGE' : classification,
      food_name: null,
      food_category: null,
      recognition_confidence: null,
      visible_observations: [],
      image_quality: obj.image_quality as AiClassificationResult['image_quality'],
      requires_manual_review: true,
      message:
        typeof obj.message === 'string' && obj.message.trim()
          ? obj.message
          : 'No identifiable food detected. Please upload a food photograph.',
    };
  }

  const category =
    typeof obj.food_category === 'string' && VALID_CATEGORIES.has(obj.food_category as FoodCategory)
      ? (obj.food_category as FoodCategory)
      : 'Other';

  const confidence =
    typeof obj.recognition_confidence === 'number' &&
    obj.recognition_confidence >= 0 &&
    obj.recognition_confidence <= 1
      ? obj.recognition_confidence
      : null;

  return {
    is_food: true,
    classification: 'FOOD_DETECTED',
    food_name:
      typeof obj.food_name === 'string' && obj.food_name.trim() ? obj.food_name : 'Unknown Food',
    food_category: category,
    recognition_confidence: confidence,
    visible_observations: Array.isArray(obj.visible_observations)
      ? obj.visible_observations.filter((v): v is string => typeof v === 'string')
      : [],
    image_quality: obj.image_quality as AiClassificationResult['image_quality'],
    requires_manual_review: true,
    message:
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message
        : 'Food identified. Please verify the details.',
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function classifyFoodImage(
  file: File,
  externalSignal?: AbortSignal
): Promise<AiClassificationResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Unsupported image format. Please upload JPEG, PNG, or WebP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Image exceeds the 8 MB size limit.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    // 1. Try dedicated Python FastAPI AI service if configured
    if (AI_SERVICE_URL) {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(`${AI_SERVICE_URL}/classify`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.detail || `AI service returned HTTP ${response.status}`);
      }
      const raw = await response.json();
      const validated = validateAiResponse(raw);
      return { ...validated, source: 'python-api' };
    }

    // 2. Try Supabase Edge Function if configured, with seamless on-device PWA AI fallback
    if (isSupabaseConfigured && supabase) {
      try {
        const image_base64 = await fileToBase64(file);
        const { data, error } = await supabase.functions.invoke('ai-food-classify', {
          body: { image_base64, mime_type: file.type },
        });
        if (!error && data && !String(data.message || '').includes('GEMINI_API_KEY')) {
          const validated = validateAiResponse(data);
          return { ...validated, source: 'edge-function' };
        }
      } catch {
        // Fall through to on-device PWA Vision AI
      }
    }

    // 3. On-Device PWA Vision AI (TensorFlow.js MobileNet + Admin-Trained Prototypes)
    return await classifyWithPwaAi(file);
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
