import React, { useState } from 'react';
import { Building2, CheckCircle2, ClipboardCheck, ExternalLink, FileText, XCircle } from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';
import { getSignedDocumentUrl, verifyNgoWithAudit } from '../services/commandCenterService';
import type { NgoProfile } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';

export const VerificationCenterPage: React.FC = () => {
  const { state, hasPermission, refreshState } = useAdminAuth();
  const [selected, setSelected] = useState<NgoProfile | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [signedLink, setSignedLink] = useState('');

  const canVerify = hasPermission('can_verify_ngos');

  const handleOpenDoc = async (filePath: string) => {
    setError('');
    try {
      const url = await getSignedDocumentUrl(filePath);
      setSignedLink(url);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to access signed document URL.');
    }
  };

  const handleDecision = async (status: 'VERIFIED' | 'REJECTED') => {
    if (!selected) return;
    if (status === 'REJECTED' && !reason.trim()) {
      setError('Please provide a rejection reason or requested document note.');
      return;
    }
    setError('');
    try {
      await verifyNgoWithAudit(selected, status, reason.trim() || undefined);
      await refreshState();
      setSelected(null);
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
          <ClipboardCheck className="w-6 h-6 text-[#168A36]" />
          <span>NGO Verification Center</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#5E6B62]">
          Inspect confidential NGO certificates via short-lived signed URLs. Every decision is
          audit-logged.
        </p>
      </div>

      {state.ngoProfiles.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No NGO applications found"
          description="NGO registration applications and compliance documents will appear here."
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.ngoProfiles.map((ngo) => (
            <div key={ngo.id} className="cc-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-sm text-[#17231B]">{ngo.organisation_name}</h3>
                  <StatusBadge status={ngo.verification_status} />
                </div>
                <p className="text-xs text-[#5E6B62] mt-1">
                  {ngo.organisation_type} · Reg: {ngo.registration_number}
                </p>
                <p className="text-xs text-[#5E6B62] mt-1">
                  Documents: {ngo.documents?.length || 0}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelected(ngo);
                  setSignedLink('');
                  setError('');
                }}
                className="cc-btn-secondary w-full py-2 text-xs"
              >
                Inspect Documents
              </button>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="cc-card p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#17231B]">{selected.organisation_name}</h2>
                <p className="text-xs text-[#5E6B62]">Reg #: {selected.registration_number}</p>
              </div>
              <StatusBadge status={selected.verification_status} />
            </div>

            {error && <p className="text-xs text-[#DC4545] bg-[#FDECEC] p-2.5 rounded-lg">{error}</p>}

            <div className="p-3 rounded-xl bg-[#F6FAF7] text-xs space-y-1">
              <p><strong>Contact:</strong> {selected.contact_person} ({selected.phone})</p>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Address:</strong> {selected.full_address}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[#5E6B62]">Uploaded Documents</h3>
              {(selected.documents || []).length === 0 ? (
                <p className="text-xs text-[#5E6B62]">No documents uploaded.</p>
              ) : (
                selected.documents!.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-2.5 rounded-lg border border-[#E2EAE4] flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <FileText className="w-4 h-4 text-[#168A36]" />
                      {doc.document_type.replace(/_/g, ' ')}
                    </span>
                    <button
                      onClick={() => handleOpenDoc(doc.file_path)}
                      className="text-[#075C27] font-semibold inline-flex items-center gap-1 hover:underline"
                    >
                      <span>Signed View</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
              {signedLink && (
                <p className="text-[11px] text-[#168A36]">
                  Opened short-lived signed URL (expires in 120s).
                </p>
              )}
            </div>

            {canVerify ? (
              <div className="space-y-3 pt-2 border-t border-[#E2EAE4]">
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Rejection reason or request for additional documents..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E2EAE4]"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleDecision('VERIFIED')}
                    className="cc-btn-primary flex-1 py-2 text-xs inline-flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => handleDecision('REJECTED')}
                    className="flex-1 py-2 text-xs rounded-lg bg-[#FDECEC] text-[#DC4545] font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <XCircle className="w-4 h-4" /> Reject / Request Docs
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#5E6B62]">
                Read-only view (your role lacks <code>can_verify_ngos</code> permission).
              </p>
            )}

            <button
              onClick={() => setSelected(null)}
              className="cc-btn-secondary w-full py-2 text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
