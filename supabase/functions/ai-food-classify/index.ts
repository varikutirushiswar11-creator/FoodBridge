// Supabase Edge Function: ai-food-classify
// Two-stage image validation + food identification using Gemini Vision API.
// Never invents food data or fake confidence scores.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_CATEGORIES = new Set([
  "Rice",
  "Biryani",
  "Curries",
  "Vegetables",
  "Fruits",
  "Bakery",
  "Snacks",
  "Packaged Food",
  "Other",
]);

const PROMPT = `You are a strict two-stage food donation image validator for FoodBridge.
STAGE 1 (IMAGE VALIDATION):
Determine if this photograph clearly shows identifiable human food suitable for donation.
Reject (is_food=false) any human selfies, people, animals/dogs, vehicles/cars, landscapes, buildings, documents, screenshots of UI/text, empty tables, or random non-food objects.
If the image is too blurry, dark, or ambiguous, set classification to UNCLEAR_IMAGE or LOW_QUALITY_IMAGE and is_food=false.

STAGE 2 (FOOD IDENTIFICATION - ONLY IF is_food=true AND classification=FOOD_DETECTED):
Identify food_name (or "Unknown Food" if unsure), food_category (one of: Rice, Biryani, Curries, Vegetables, Fruits, Bakery, Snacks, Packaged Food, Other), visible_observations (array of short strings of what is actually visible), and image_quality (GOOD, UNCLEAR, or LOW_QUALITY).
Set recognition_confidence to null.

Return ONLY valid JSON:
{
  "is_food": boolean,
  "classification": "FOOD_DETECTED" | "NON_FOOD_IMAGE" | "UNCLEAR_IMAGE" | "LOW_QUALITY_IMAGE",
  "food_name": string | null,
  "food_category": string | null,
  "recognition_confidence": null,
  "visible_observations": string[],
  "image_quality": "GOOD" | "UNCLEAR" | "LOW_QUALITY",
  "requires_manual_review": true,
  "message": string
}`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { image_base64, mime_type } = await req.json();
    if (!image_base64 || !mime_type) {
      return new Response(JSON.stringify({ error: "Missing image_base64 or mime_type." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          is_food: false,
          classification: "UNCLEAR_IMAGE",
          food_name: null,
          food_category: null,
          recognition_confidence: null,
          visible_observations: [],
          image_quality: "GOOD",
          requires_manual_review: true,
          message:
            "AI Vision API key (GEMINI_API_KEY) is not configured in Supabase Edge Function secrets. Please enter food details manually.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);

    const apiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: PROMPT },
                { inline_data: { mime_type, data: image_base64 } },
              ],
            },
          ],
          generationConfig: {
            response_mime_type: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );
    clearTimeout(timeout);

    if (!apiResp.ok) {
      const errText = await apiResp.text();
      return new Response(JSON.stringify({ error: `Vision API error: ${errText}` }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const json = await apiResp.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty response from Vision AI model.");
    }

    const parsed = JSON.parse(rawText);
    const classification = parsed.classification;
    if (
      !["FOOD_DETECTED", "NON_FOOD_IMAGE", "UNCLEAR_IMAGE", "LOW_QUALITY_IMAGE"].includes(
        classification
      )
    ) {
      throw new Error("Malformed classification from Vision AI.");
    }

    if (classification !== "FOOD_DETECTED" || !parsed.is_food) {
      return new Response(
        JSON.stringify({
          is_food: false,
          classification: classification === "FOOD_DETECTED" ? "NON_FOOD_IMAGE" : classification,
          food_name: null,
          food_category: null,
          recognition_confidence: null,
          visible_observations: [],
          image_quality: parsed.image_quality || "GOOD",
          requires_manual_review: true,
          message:
            parsed.message || "No identifiable food detected. Please upload a food photograph.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const foodCategory = VALID_CATEGORIES.has(parsed.food_category)
      ? parsed.food_category
      : "Other";

    return new Response(
      JSON.stringify({
        is_food: true,
        classification: "FOOD_DETECTED",
        food_name: parsed.food_name || "Unknown Food",
        food_category: foodCategory,
        recognition_confidence: null,
        visible_observations: Array.isArray(parsed.visible_observations)
          ? parsed.visible_observations
          : [],
        image_quality: parsed.image_quality || "GOOD",
        requires_manual_review: true,
        message: "Food identified. Please verify the details.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
