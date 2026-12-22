import type { AiClassificationResult, FoodCategory } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AI_SERVICE_URL = import.meta.env.VITE_AI_SERVICE_URL as string | undefined;

const SAFETY_DISCLAIMER =
  'AI suggestions are assistive only. Donors and NGOs must manually verify food freshness, storage temperature, and safety.';

function clientHeuristicClassify(filename: string): AiClassificationResult {
  const lower = filename.toLowerCase();
  let suggested_category: FoodCategory = 'Cooked Meals';
  let suggested_name = 'Prepared Surplus Meal Trays';
  let estimated_servings = 25;
  let confidence = 0.84;

  if (lower.includes('biryani') || lower.includes('rice') || lower.includes('pulao')) {
    suggested_category = 'Rice';
    suggested_name = 'Vegetable Biryani & Steamed Rice';
    estimated_servings = 30;
    confidence = 0.91;
  } else if (lower.includes('bread') || lower.includes('cake') || lower.includes('bakery') || lower.includes('pastry')) {
    suggested_category = 'Bakery';
    suggested_name = 'Assorted Fresh Bakery Loaves';
    estimated_servings = 20;
    confidence = 0.89;
  } else if (lower.includes('veg') || lower.includes('salad') || lower.includes('tomato')) {
    suggested_category = 'Vegetables';
    suggested_name = 'Fresh Assorted Vegetables';
    estimated_servings = 35;
    confidence = 0.87;
  } else if (lower.includes('fruit') || lower.includes('apple') || lower.includes('banana')) {
    suggested_category = 'Fruits';
    suggested_name = 'Fresh Seasonal Fruits';
    estimated_servings = 28;
    confidence = 0.88;
  } else if (lower.includes('pack') || lower.includes('box') || lower.includes('biscuit')) {
    suggested_category = 'Packaged Food';
    suggested_name = 'Sealed Packaged Food Boxes';
    estimated_servings = 40;
    confidence = 0.86;
  }

  return {
    suggested_category,
    suggested_name,
    estimated_servings,
    confidence,
    safety_disclaimer: SAFETY_DISCLAIMER,
    source: 'client-heuristic-fallback',
  };
}

export async function classifyFoodImage(file: File): Promise<AiClassificationResult> {
  // 1. Try Python FastAPI microservice if configured
  if (AI_SERVICE_URL) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(`${AI_SERVICE_URL}/classify`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (response.ok) {
        const data = await response.json();
        return {
          suggested_category: data.suggested_category,
          suggested_name: data.suggested_name,
          estimated_servings: data.estimated_servings,
          confidence: data.confidence,
          safety_disclaimer: data.safety_disclaimer || SAFETY_DISCLAIMER,
          source: 'python-api',
        };
      }
    } catch {
      // Fall through to Edge Function or local heuristic
    }
  }

  // 2. Try Supabase Edge Function if configured
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-food-classify', {
        body: { filename: file.name },
      });
      if (!error && data?.suggested_category) {
        return {
          suggested_category: data.suggested_category,
          suggested_name: data.suggested_name,
          estimated_servings: data.estimated_servings,
          confidence: data.confidence,
          safety_disclaimer: data.safety_disclaimer || SAFETY_DISCLAIMER,
          source: 'edge-function',
        };
      }
    } catch {
      // Fall through to heuristic fallback
    }
  }

  // 3. Deterministic client fallback (clearly tagged as fallback)
  await new Promise((r) => setTimeout(r, 450));
  return clientHeuristicClassify(file.name);
}
