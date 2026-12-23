import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Thermometer, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { recordTraceabilityEvent } from '../../services/traceabilityService';
import type { Donation, TraceabilityEventType } from '../../types';
import { formatDateTime } from '../../utils/format';

interface TraceabilityPanelProps {
  donation: Donation;
}

export const TraceabilityPanel: React.FC<TraceabilityPanelProps> = ({ donation }) => {
  const { user, db, refreshDb } = useAuth();
  const [eventType, setEventType] = useState<TraceabilityEventType>('STORAGE_CHECK');
  const [tempCelsius, setTempCelsius] = useState('');
  const [sensorSource, setSensorSource] = useState<'MANUAL' | 'IOT_SENSOR'>('MANUAL');
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const logs = (db.traceabilityLogs || []).filter((l) => l.donation_id === donation.id);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setSaving(true);
    try {
      await recordTraceabilityEvent({
        donation_id: donation.id,
        actor_id: user.id,
        event_type: eventType,
        temperature_celsius: tempCelsius ? Number(tempCelsius) : null,
        sensor_source: sensorSource,
        inspection_passed:
          eventType === 'HUMAN_INSPECTION' ? true : eventType === 'REJECTED' ? false : null,
        rejection_reason: eventType === 'REJECTED' ? rejectionReason.trim() : null,
        notes: notes.trim() || null,
      });
      await refreshDb();
      setTempCelsius('');
      setNotes('');
      setRejectionReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log traceability event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pt-3 border-t border-[#E4EBE5]">
      <div className="flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-[#168A36]" />
        <h4 className="text-xs font-bold text-[#17231B] uppercase tracking-wider">
          Food Safety & Traceability Chain
        </h4>
      </div>

      {/* Baseline Preparation Record */}
      <div className="p-3 rounded-xl bg-[#F7FAF8] text-xs space-y-1">
        <p>
          <strong>Prepared:</strong> {formatDateTime(donation.prepared_at)} ({donation.storage_condition})
        </p>
        <p>
          <strong>Available Until:</strong> {formatDateTime(donation.available_until)}
        </p>
      </div>

      {/* Recorded Events */}
      {logs.length > 0 && (
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {logs.map((log) => (
            <div
              key={log.id}
              className={`p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                log.event_type === 'REJECTED'
                  ? 'bg-[#FDECEC] border-[#F5C2C2]'
                  : 'bg-white border-[#E4EBE5]'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[#17231B]">
                  {log.event_type === 'REJECTED' ? (
                    <XCircle className="w-3.5 h-3.5 text-[#DC4545]" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#168A36]" />
                  )}
                  <span>{log.event_type.replace(/_/g, ' ')}</span>
                  {log.temperature_celsius !== null && log.temperature_celsius !== undefined && (
                    <span className="inline-flex items-center gap-0.5 text-[#075C27] bg-[#E6F5E9] px-1.5 py-0.5 rounded-full text-[10px]">
                      <Thermometer className="w-3 h-3" /> {log.temperature_celsius}°C (
                      {log.sensor_source})
                    </span>
                  )}
                </div>
                {log.rejection_reason && (
                  <p className="text-[#DC4545] mt-0.5">Reason: {log.rejection_reason}</p>
                )}
                {log.notes && <p className="text-[#68746C] mt-0.5">{log.notes}</p>}
              </div>
              <span className="text-[10px] text-[#68746C] shrink-0">
                {formatDateTime(log.recorded_at)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Record New Check / Inspection / Rejection */}
      <form onSubmit={handleRecord} className="p-3 rounded-xl bg-[#F7FAF8] border border-[#E4EBE5] space-y-2.5">
        <p className="text-xs font-semibold text-[#17231B]">
          Log Human Inspection / Temperature Check
        </p>
        {error && <p className="text-xs text-[#DC4545]">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value as TraceabilityEventType)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E4EBE5] bg-white"
          >
            <option value="STORAGE_CHECK">Storage Temp Check</option>
            <option value="HUMAN_INSPECTION">Human Inspection Passed</option>
            <option value="REJECTED">Reject Food (Unsafe)</option>
          </select>
          <div className="flex gap-1.5">
            <input
              type="number"
              step="0.1"
              value={tempCelsius}
              onChange={(e) => setTempCelsius(e.target.value)}
              placeholder="Temp °C"
              className="w-1/2 px-2 py-1.5 text-xs rounded-lg border border-[#E4EBE5] bg-white"
            />
            <select
              value={sensorSource}
              onChange={(e) => setSensorSource(e.target.value as 'MANUAL' | 'IOT_SENSOR')}
              className="w-1/2 px-1.5 py-1.5 text-[11px] rounded-lg border border-[#E4EBE5] bg-white"
            >
              <option value="MANUAL">Manual</option>
              <option value="IOT_SENSOR">IoT Sensor</option>
            </select>
          </div>
        </div>
        {eventType === 'REJECTED' && (
          <input
            type="text"
            required
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Mandatory rejection reason (cancels human distribution)"
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#F5C2C2] bg-white"
          />
        )}
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Inspection notes (optional)"
          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E4EBE5] bg-white"
        />
        <button type="submit" disabled={saving} className="fb-btn-secondary w-full py-1.5 text-xs">
          {saving ? 'Recording...' : 'Record Traceability Event'}
        </button>
      </form>
    </div>
  );
};
