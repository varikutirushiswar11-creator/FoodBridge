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
  { pattern: /biryani|pilaf|pulao|fried rice|risotto|paella/i, category: 'Biryani', niceName: 'Rice / Biryani Dish' },
  { pattern: /\brice\b|idli|dosa|pongal|khichdi|congee|sushi/i, category: 'Rice', niceName: 'Rice Dish' },
  { pattern: /curry|stew|soup|hotpot|consomme|guacamole|mashed potato|meat loaf|carbonara|spaghetti|noodle|dal|sambar|gravy/i, category: 'Curries', niceName: 'Cooked Curry / Meal' },
  { pattern: /banana|orange|lemon|fig|pineapple|pomegranate|strawberry|apple|granny smith|custard apple|jackfruit|mango|grape|melon|watermelon|peach|pear|fruit/i, category: 'Fruits' },
  { pattern: /broccoli|cauliflower|zucchini|cucumber|bell pepper|mushroom|cabbage|potato|carrot|tomato|onion|corn|artichoke|radish|spinach|vegetable|salad/i, category: 'Vegetables' },
  { pattern: /bakery|french loaf|bagel|pretzel|croissant|bread|bun|cake|pie|pastry|dough|muffin|donut|tart|waffle/i, category: 'Bakery' },
  { pattern: /pizza|cheeseburger|hamburger|hotdog|burrito|taco|sandwich|popcorn|chip|cracker|cookie|ice cream|chocolate|samosa|snack/i, category: 'Snacks' },
  { pattern: /packet|carton|water bottle|pop bottle|pill bottle|milk can|jar|tin|can\b|box/i, category: 'Packaged Food' },
  { pattern: /plate|tray|bowl|dining table|restaurant|dish|food|meal|omelette|egg|tofu|cheese/i, category: 'Cooked Meals' },
];

const NON_FOOD_CLASS_PATTERN =
  /retriever|terrier|pug|poodle|shepherd|spaniel|bulldog|chihuahua|husky|dog|puppy|cat|tabby|persian|tiger|lion|bird|eagle|horse|cow|elephant|monkey|person|man|woman|groom|bride|suit|sunglasses|lipstick|wig|jersey|trench coat|sedan|cab|sports car|convertible|minivan|jeep|limousine|truck|bus|motorcycle|bicycle|scooter|castle|church|mosque|palace|skyscraper|cinema|library|bridge|fountain|tower|mountain|alp|valley|volcano|cliff|lakeside|seashore|coast|sandbar|sunset|cloud|monitor|screen|laptop|desktop computer|web site|television|keyboard|mouse|phone|bookcase|street sign|traffic light/i;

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

  // Zero-shot MobileNet food vs non-food decision
  for (const pred of predictions) {
    for (const rule of FOOD_CLASS_RULES) {
      if (rule.pattern.test(pred.className) && pred.probability >= 0.08) {
        const cleanName = titleCase(pred.className);
        return {
          is_food: true,
          classification: 'FOOD_DETECTED',
          food_name: rule.niceName || cleanName,
          food_category: rule.category,
          recognition_confidence: Number(pred.probability.toFixed(2)),
          visible_observations: observations,
          image_quality: qualityInfo.quality,
          requires_manual_review: true,
          message: `Food detected on-device (${cleanName}). Please verify the category.`,
          source: 'pwa-ai',
        };
      }
    }
  }

  // Check if clearly non-food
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
    message: 'No identifiable food detected. You can train the PWA AI on this dish in Admin AI Testing.',
    source: 'pwa-ai',
  };
}
