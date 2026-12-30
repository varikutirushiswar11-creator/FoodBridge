import React, { useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, FileText, Trash2, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { adminRemoveInvalidUser, adminVerifyNgo } from '../../services/foodbridgeService';
import { validateRealAddress } from '../../utils/geo';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import type { NgoProfile } from '../../types';

export const AdminNgoVerificationPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const [selectedNgo, setSelectedNgo] = useState<NgoProfile | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const handleApprove = async (ngoId: string) => {
    if (!user) return;
    await adminVerifyNgo(ngoId, 'VERIFIED');
    await refreshDb();
    setSelectedNgo(null);
  };

  const handleReject = async (ngoId: string) => {
    if (!user) return;
    await adminVerifyNgo(ngoId, 'REJECTED', rejectionReason || 'Incomplete documents.');
    await refreshDb();
    setRejectionReason('');
    setSelectedNgo(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#17231B]">NGO Verification Queue</h1>
        <p className="text-sm text-[#68746C]">
          Review registration certificates and approve or reject NGO applications.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {db.ngoProfiles.map((ngo) => (
          <div key={ngo.id} className="fb-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#E6F5E9] text-[#168A36] flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#17231B] text-base">
                      {ngo.organisation_name}
                    </h3>
                    <p className="text-xs text-[#68746C]">
                      {ngo.organisation_type} · Reg: {ngo.registration_number}
                    </p>
                  </div>
                </div>
                <StatusBadge status={ngo.verification_status} />
              </div>

              <div className="mt-3 text-xs text-[#68746C] space-y-1">
                <p>
                  <strong>Contact:</strong> {ngo.contact_person} ({ngo.phone})
                </p>
                <p>
                  <strong>Address:</strong> {ngo.full_address}
                </p>
                <p>
                  <strong>Documents:</strong> {ngo.documents?.length || 0} uploaded
                </p>
              </div>
            </div>

            <button
              onClick={() => setSelectedNgo(ngo)}
              className="fb-btn-secondary w-full py-2 text-xs"
            >
              Inspect Details & Documents
            </button>
          </div>
        ))}
      </div>

      <Modal
        isOpen={Boolean(selectedNgo)}
        onClose={() => setSelectedNgo(null)}
        title={selectedNgo?.organisation_name || 'NGO Review'}
      >
        {selectedNgo && (
          <div className="space-y-4 text-sm">
            <div className="bg-[#F7FAF8] p-3.5 rounded-xl text-xs space-y-1.5">
              <p>
                <strong>Registration #:</strong> {selectedNgo.registration_number}
              </p>
              <p>
                <strong>Contact:</strong> {selectedNgo.contact_person} ({selectedNgo.email})
              </p>
              <p>
                <strong>Address:</strong> {selectedNgo.full_address}{' '}
                {!validateRealAddress(selectedNgo.full_address).valid && (
                  <span className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDECEC] text-[#DC4545] text-[10px] font-bold">
                    <AlertTriangle className="w-3 h-3" /> Invalid Address
                  </span>
                )}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#68746C] mb-2">
                Uploaded Documents
              </h4>
              {(!selectedNgo.documents || selectedNgo.documents.length === 0) ? (
                <p className="text-xs text-[#68746C]">No documents uploaded yet.</p>
              ) : (
                <div className="space-y-2">
                  {selectedNgo.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2.5 rounded-xl border border-[#E4EBE5] flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#17231B]">
                        <FileText className="w-4 h-4 text-[#168A36]" />
                        {doc.document_type.replace(/_/g, ' ')} — {doc.file_name}
                      </span>
                      <span className="text-[#168A36] font-semibold">Verified Format</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Rejection Reason (if rejecting)
              </label>
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Expired registration certificate"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4EBE5]"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => handleApprove(selectedNgo.id)}
                className="fb-btn-primary flex-1 py-2.5 text-xs inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Approve NGO
              </button>
              <button
                onClick={() => handleReject(selectedNgo.id)}
                className="flex-1 py-2.5 text-xs rounded-xl bg-[#FDECEC] text-[#DC4545] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FAD4D4]"
              >
                <XCircle className="w-4 h-4" /> Reject NGO
              </button>
              <button
                onClick={async () => {
                  await adminRemoveInvalidUser(selectedNgo.user_id);
                  await refreshDb();
                  setSelectedNgo(null);
                }}
                className="py-2.5 px-3 text-xs rounded-xl bg-[#DC4545] text-white font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#B93535]"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
