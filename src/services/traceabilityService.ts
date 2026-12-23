import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { FoodTraceabilityLog, TraceabilityEventType } from '../types';
import { getLocalDbSnapshot, subscribeDb } from './foodbridgeService';

const LOCAL_STORAGE_KEY = 'foodbridge_demo_state_v3';

export interface RecordTraceabilityInput {
  donation_id: string;
  actor_id: string;
  event_type: TraceabilityEventType;
  temperature_celsius?: number | null;
  sensor_source?: 'MANUAL' | 'IOT_SENSOR';
  inspection_passed?: boolean | null;
  rejection_reason?: string | null;
  notes?: string | null;
}

export async function recordTraceabilityEvent(
  input: RecordTraceabilityInput
): Promise<FoodTraceabilityLog> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('food_traceability_logs')
      .insert({
        donation_id: input.donation_id,
        actor_id: input.actor_id,
        event_type: input.event_type,
        temperature_celsius: input.temperature_celsius ?? null,
        sensor_source: input.sensor_source ?? 'MANUAL',
        inspection_passed: input.inspection_passed ?? null,
        rejection_reason: input.rejection_reason ?? null,
        notes: input.notes ?? null,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to record traceability log.');
    }

    // If food is rejected during human inspection, cancel donation so it is never distributed for human consumption
    if (input.event_type === 'REJECTED') {
      await supabase
        .from('donations')
        .update({ status: 'CANCELLED' })
        .eq('id', input.donation_id);
    }

    return data as FoodTraceabilityLog;
  }

  const db = getLocalDbSnapshot();
  const entry: FoodTraceabilityLog = {
    id: `trace-${Date.now()}`,
    donation_id: input.donation_id,
    actor_id: input.actor_id,
    event_type: input.event_type,
    temperature_celsius: input.temperature_celsius ?? null,
    sensor_source: input.sensor_source ?? 'MANUAL',
    inspection_passed: input.inspection_passed ?? null,
    rejection_reason: input.rejection_reason ?? null,
    notes: input.notes ?? null,
    recorded_at: new Date().toISOString(),
  };

  db.traceabilityLogs = [entry, ...(db.traceabilityLogs || [])];

  if (input.event_type === 'REJECTED') {
    const don = db.donations.find((d) => d.id === input.donation_id);
    if (don) don.status = 'CANCELLED';
  }

  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
  return entry;
}

export { subscribeDb };
