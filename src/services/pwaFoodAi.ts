// On-Device Trainable PWA Vision AI for FoodBridge
// Powered by TensorFlow.js + MobileNet v2 (runs 100% in the browser/PWA, works offline & online).
// Supports:
//  1. Image quality & blur/brightness check
//  2. Two-stage validation (Food vs Non-Food rejection)
//  3. Few-shot transfer learning via MobileNet embeddings trained in Admin AI Portal

import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import type { AiClassificationResult, AiImageQuality, FoodCategory } from '../types';

const PROTOTYPE_STORAGE_KEY = 'foodbridge_pwa_ai_prototypes_v1';

export interface TrainedFoodPrototype {
  id: string;
  label: string;
  isFood: boolean;
  category: FoodCategory | null;
  embedding: number[];
  trainedAt: string;
}

let modelPromise: Promise<mobilenet.MobileNet> | null = null;

export async function loadPwaFoodModel(): Promise<mobilenet.MobileNet> {
  if (!modelPromise) {
    modelPromise = (async () => {
      await tf.ready();
      return mobilenet.load({ version: 2, alpha: 1.0 });
    })().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  return modelPromise;
}

function loadPrototypes(): TrainedFoodPrototype[] {
  try {
    const raw = localStorage.getItem(PROTOTYPE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePrototypes(list: TrainedFoodPrototype[]): void {
  try {
    localStorage.setItem(PROTOTYPE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function getPwaTrainingStats(): { total: number; foodCount: number; nonFoodCount: number; labels: string[] } {
  const protos = loadPrototypes();
  const foodCount = protos.filter((p) => p.isFood).length;
  const nonFoodCount = protos.filter((p) => !p.isFood).length;
  const labels = Array.from(new Set(protos.map((p) => p.label)));
  return { total: protos.length, foodCount, nonFoodCount, labels };
}

export function clearPwaTrainingData(): void {
  try {
    localStorage.removeItem(PROTOTYPE_STORAGE_KEY);
  } catch {}
}

function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 224;
        const canvas = document.createElement('canvas');
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas 2D context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, maxDim, maxDim);
        URL.revokeObjectURL(url);
        resolve(canvas);
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to decode image file.'));
    };
    img.src = url;
  });
}

function analyzeImageQuality(canvas: HTMLCanvasElement): {
  quality: AiImageQuality;
  avgBrightness: number;
  edgeVariance: number;
} {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { quality: 'GOOD', avgBrightness: 128, edgeVariance: 50 };

  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sumLum = 0;
  const lum = new Float32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    lum[p] = y;
    sumLum += y;
  }
  const avgBrightness = sumLum / (width * height);

  // Compute simple gradient/edge energy to catch severe blur or blank images
  let edgeSum = 0;
  let edgeCount = 0;
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const idx = y * width + x;
      const gx = Math.abs(lum[idx + 1] - lum[idx - 1]);
      const gy = Math.abs(lum[idx + width] - lum[idx - width]);
      edgeSum += gx + gy;
      edgeCount++;
    }
  }
  const edgeVariance = edgeCount > 0 ? edgeSum / edgeCount : 0;

  if (avgBrightness < 24 || avgBrightness > 246 || edgeVariance < 6) {
    return { quality: 'LOW_QUALITY', avgBrightness, edgeVariance };
  }
  if (avgBrightness < 42 || edgeVariance < 12) {
    return { quality: 'UNCLEAR', avgBrightness, edgeVariance };
  }
  return { quality: 'GOOD', avgBrightness, edgeVariance };
}

function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (const v of vec) norm += v * v;
  const denom = Math.sqrt(norm) || 1;
  return vec.map((v) => v / denom);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot;
}

async function extractEmbedding(model: mobilenet.MobileNet, canvas: HTMLCanvasElement): Promise<number[]> {
  const tensor = model.infer(canvas, true);
  const raw = Array.from(await tensor.data());
  tensor.dispose();
  return normalizeVector(raw);
}

// Map ImageNet class substrings to FoodBridge categories
const FOOD_CLASS_RULES: Array<{ pattern: RegExp; category: FoodCategory; niceName?: string }> = [
  { pattern: /biryani|pilaf|pulao|fried rice|risotto|paella/i, category: 'Biryani', niceName: 'Biryani / Rice Dish' },
  { pattern: /\brice\b|idli|dosa|pongal|khichdi|congee|sushi/i, category: 'Rice', niceName: 'Rice Dish' },
  { pattern: /curry|stew|soup|hotpot|consomme|guacamole|mashed potato|meat loaf|carbonara|spaghetti|noodle|dal|sambar|gravy/i, category: 'Curries', niceName: 'Cooked Curry / Meal' },
  { pattern: /banana|orange|lemon|fig|pineapple|pomegranate|strawberry|apple|granny smith|custard apple|jackfruit|mango|grape|melon|watermelon|peach|pear|fruit/i, category: 'Fruits' },
  { pattern: /broccoli|cauliflower|zucchini|cucumber|bell pepper|mushroom|cabbage|potato|carrot|tomato|onion|corn|artichoke|radish|spinach|vegetable|salad/i, category: 'Vegetables' },
  { pattern: /bakery|french loaf|bagel|pretzel|croissant|bread|bun|cake|pie|pastry|dough|muffin|donut|tart|waffle/i, category: 'Bakery' },
  { pattern: /pizza|cheeseburger|hamburger|hotdog|burrito|taco|sandwich|popcorn|chip|cracker|cookie|ice cream|chocolate|samosa|snack/i, category: 'Snacks' },
  { pattern: /packet|carton|water bottle|pop bottle|pill bottle|milk can|jar|tin|can\b|box/i, category: 'Packaged Food' },
  {
    pattern: /plate|platter|tray|bowl|soup bowl|mixing bowl|wok|frying pan|caldron|dutch oven|crock pot|rotisserie|drumstick|dining table|restaurant|dish|food|meal|omelette|egg|tofu|cheese|wooden spoon|ladle|spatula/i,
    category: 'Cooked Meals',
    niceName: 'Prepared Meal / Dish',
  },
];

const NON_FOOD_CLASS_PATTERN =
  /retriever|terrier|pug|poodle|shepherd|spaniel|bulldog|chihuahua|husky|dog|puppy|cat|tabby|persian|tiger|lion|bird|eagle|horse|cow|elephant|monkey|person|man|woman|groom|bride|suit|sunglasses|lipstick|wig|jersey|trench coat|sedan|cab|sports car|convertible|minivan|jeep|limousine|truck|bus|motorcycle|bicycle|scooter|castle|church|mosque|palace|skyscraper|cinema|library|bridge|fountain|tower|mountain|alp|valley|volcano|cliff|lakeside|seashore|coast|sandbar|sunset|cloud|monitor|screen|laptop|desktop computer|web site|television|keyboard|mouse|phone|bookcase|street sign|traffic light/i;

/**
 * Analyze visual food-likeness (warm/spice/rice/herb colors + fine grain texture)
 * to help recognize Indian & regional dishes (e.g. Biryani, Curries, Thali) that
 * ImageNet's 1000-class MobileNet labels lack.
 */
function analyzeFoodVisualFeatures(canvas: HTMLCanvasElement): {
  isLikelyCookedFood: boolean;
  isLikelyBiryaniOrRice: boolean;
  warmRatio: number;
  fineTextureScore: number;
} {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { isLikelyCookedFood: false, isLikelyBiryaniOrRice: false, warmRatio: 0, fineTextureScore: 0 };
  }
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const total = width * height;
  let warmFoodPixels = 0;
  let saffronOrGoldPixels = 0;
  let whiteRicePixels = 0;
  let herbGreenPixels = 0;
  let highFreqDiff = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Warm cooked food / curry / roasted / saffron / spice tones
    if (r > b + 20 && r > 70 && g > 40) {
      warmFoodPixels++;
      if (r > 165 && g > 110 && b < 120) {
        saffronOrGoldPixels++;
      }
    }
    // White / cream rice / raita tones
    if (r > 185 && g > 180 && b > 155 && Math.abs(r - g) < 28) {
      whiteRicePixels++;
    }
    // Fresh herb / vegetable greens
    if (g > r + 15 && g > b + 15 && g > 65) {
      herbGreenPixels++;
    }
    if (i >= 4) {
      highFreqDiff += Math.abs(r - data[i - 4]) + Math.abs(g - data[i - 3]);
    }
  }

  const warmRatio = warmFoodPixels / total;
  const saffronRatio = saffronOrGoldPixels / total;
  const riceRatio = whiteRicePixels / total;
  const greenRatio = herbGreenPixels / total;
  const fineTextureScore = highFreqDiff / (total * 2);

  const isLikelyBiryaniOrRice =
    (saffronRatio >= 0.12 && riceRatio >= 0.05 && fineTextureScore >= 18) ||
    (warmRatio >= 0.3 && riceRatio >= 0.08 && fineTextureScore >= 20);

  const isLikelyCookedFood =
    isLikelyBiryaniOrRice ||
    ((warmRatio + greenRatio >= 0.28) && fineTextureScore >= 16);

  return { isLikelyCookedFood, isLikelyBiryaniOrRice, warmRatio, fineTextureScore };
}

function titleCase(str: string): string {
  return str
    .split(',')[0]
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Train the on-device PWA AI with a labeled photo sample using MobileNet feature embeddings.
 */
export async function trainPwaFoodSample(
  file: File,
  label: string,
  category: FoodCategory | null,
  isFood: boolean
): Promise<{ totalPrototypes: number }> {
  const model = await loadPwaFoodModel();
  const canvas = await fileToCanvas(file);
  const embedding = await extractEmbedding(model, canvas);

  const existing = loadPrototypes();
  const entry: TrainedFoodPrototype = {
    id: `proto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim() || 'Labeled Sample',
    isFood,
    category: isFood ? (category || 'Cooked Meals') : null,
    embedding,
    trainedAt: new Date().toISOString(),
  };
  const updated = [entry, ...existing].slice(0, 120);
  savePrototypes(updated);
  return { totalPrototypes: updated.length };
}

/**
 * Classify an image locally inside the PWA using:
 *  1) Image quality check
 *  2) Trained few-shot MobileNet prototype matching (if trained samples exist)
 *  3) MobileNet v2 ImageNet zero-shot food/non-food classification
 */
export async function classifyWithPwaAi(file: File): Promise<AiClassificationResult> {
  const canvas = await fileToCanvas(file);
  const qualityInfo = analyzeImageQuality(canvas);
  const model = await loadPwaFoodModel();

  const [predictions, embedding] = await Promise.all([
    model.classify(canvas, 5),
    extractEmbedding(model, canvas),
  ]);

  const observations = predictions.map(
    (p) => `${p.className.split(',')[0]} (${Math.round(p.probability * 100)}%)`
  );

  // Check trained prototypes first (transfer learning from Admin AI Testing)
  const prototypes = loadPrototypes();
  let bestProto: TrainedFoodPrototype | null = null;
  let bestSim = -1;
  for (const proto of prototypes) {
    const sim = cosineSimilarity(embedding, proto.embedding);
    if (sim > bestSim) {
      bestSim = sim;
      bestProto = proto;
    }
  }

  if (bestProto && bestSim >= 0.78) {
    if (!bestProto.isFood) {
      return {
        is_food: false,
        classification: 'NON_FOOD_IMAGE',
        food_name: null,
        food_category: null,
        recognition_confidence: Number(bestSim.toFixed(2)),
        visible_observations: [`Matched trained non-food: ${bestProto.label}`, ...observations.slice(0, 2)],
        image_quality: qualityInfo.quality,
        requires_manual_review: true,
        message: `Rejected by trained PWA AI (${bestProto.label}, ${Math.round(bestSim * 100)}% match).`,
        source: 'pwa-ai-trained',
      };
    }

    return {
      is_food: true,
      classification: 'FOOD_DETECTED',
      food_name: bestProto.label,
      food_category: bestProto.category || 'Cooked Meals',
      recognition_confidence: Number(bestSim.toFixed(2)),
      visible_observations: [`Matched trained food: ${bestProto.label}`, ...observations.slice(0, 2)],
      image_quality: qualityInfo.quality,
      requires_manual_review: true,
      message: `Food identified by trained PWA AI: ${bestProto.label}.`,
      source: 'pwa-ai-trained',
    };
  }

  // Reject severe low-quality / dark / blank images
  if (qualityInfo.quality === 'LOW_QUALITY') {
    return {
      is_food: false,
      classification: 'LOW_QUALITY_IMAGE',
      food_name: null,
      food_category: null,
      recognition_confidence: null,
      visible_observations: observations,
      image_quality: 'LOW_QUALITY',
      requires_manual_review: true,
      message: 'Image is too dark, overexposed, or blurry to verify food safely.',
      source: 'pwa-ai',
    };
  }

  const visualFeatures = analyzeFoodVisualFeatures(canvas);

  // Reject high-confidence non-food objects first (e.g. dogs, selfies, cars, buildings, screens)
  const strongNonFoodMatch = predictions.find(
    (p) => NON_FOOD_CLASS_PATTERN.test(p.className) && p.probability >= 0.22
  );
  if (strongNonFoodMatch) {
    return {
      is_food: false,
      classification: 'NON_FOOD_IMAGE',
      food_name: null,
      food_category: null,
      recognition_confidence: Number(strongNonFoodMatch.probability.toFixed(2)),
      visible_observations: observations,
      image_quality: qualityInfo.quality,
      requires_manual_review: true,
      message: `Non-food image detected (${titleCase(strongNonFoodMatch.className)}). Please upload a clear food photograph.`,
      source: 'pwa-ai',
    };
  }

  // Zero-shot MobileNet food / dishware decision
  for (const pred of predictions) {
    for (const rule of FOOD_CLASS_RULES) {
      if (rule.pattern.test(pred.className) && pred.probability >= 0.06) {
        const cleanName = titleCase(pred.className);
        const isGenericDishware =
          rule.category === 'Cooked Meals' &&
          /plate|platter|tray|bowl|wok|pan|caldron|oven|pot|spoon|ladle|table/i.test(pred.className);

        const resolvedCategory: FoodCategory =
          isGenericDishware && visualFeatures.isLikelyBiryaniOrRice ? 'Biryani' : rule.category;
        const resolvedName =
          isGenericDishware && visualFeatures.isLikelyBiryaniOrRice
            ? 'Biryani / Rice Dish'
            : rule.niceName || cleanName;

        return {
          is_food: true,
          classification: 'FOOD_DETECTED',
          food_name: resolvedName,
          food_category: resolvedCategory,
          recognition_confidence: Number(pred.probability.toFixed(2)),
          visible_observations: observations,
          image_quality: qualityInfo.quality,
          requires_manual_review: true,
          message: `Food detected on-device (${resolvedName}). Please verify the dish name and category.`,
          source: 'pwa-ai',
        };
      }
    }
  }

  // Visual food-color & grain-texture fallback for regional/Indian dishes (Biryani, Curries, Thali)
  // when MobileNet's 1000 ImageNet classes lack the exact dish name.
  if (visualFeatures.isLikelyCookedFood && qualityInfo.quality === 'GOOD') {
    const inferredName = visualFeatures.isLikelyBiryaniOrRice
      ? 'Biryani / Rice Dish'
      : 'Cooked Meal / Curry';
    const inferredCategory: FoodCategory = visualFeatures.isLikelyBiryaniOrRice
      ? 'Biryani'
      : 'Cooked Meals';
    return {
      is_food: true,
      classification: 'FOOD_DETECTED',
      food_name: inferredName,
      food_category: inferredCategory,
      recognition_confidence: 0.72,
      visible_observations: [
        visualFeatures.isLikelyBiryaniOrRice
          ? 'Detected saffron/golden rice grains & garnish'
          : 'Detected cooked food colors & texture',
        ...observations.slice(0, 2),
      ],
      image_quality: qualityInfo.quality,
      requires_manual_review: true,
      message: `Food detected via visual dish analysis (${inferredName}). Please verify the dish name and category.`,
      source: 'pwa-ai',
    };
  }

  // Check if any lower-confidence non-food class matched
  const nonFoodMatch = predictions.find((p) => NON_FOOD_CLASS_PATTERN.test(p.className));
  if (nonFoodMatch) {
    return {
      is_food: false,
      classification: 'NON_FOOD_IMAGE',
      food_name: null,
      food_category: null,
      recognition_confidence: Number(nonFoodMatch.probability.toFixed(2)),
      visible_observations: observations,
      image_quality: qualityInfo.quality,
      requires_manual_review: true,
      message: `Non-food image detected (${titleCase(nonFoodMatch.className)}). Please upload a food photograph.`,
      source: 'pwa-ai',
    };
  }

  return {
    is_food: false,
    classification: qualityInfo.quality === 'UNCLEAR' ? 'UNCLEAR_IMAGE' : 'NON_FOOD_IMAGE',
    food_name: null,
    food_category: null,
    recognition_confidence: null,
    visible_observations: observations,
    image_quality: qualityInfo.quality,
    requires_manual_review: true,
    message:
      'AI could not match this photo to a known food class. Please upload a clearer top-down food photo or train this dish in Admin AI Testing.',
    source: 'pwa-ai',
  };
}
