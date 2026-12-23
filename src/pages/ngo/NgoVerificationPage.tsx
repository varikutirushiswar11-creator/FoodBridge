import React, { useState } from 'react';
import { CheckCircle2, FileText, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { updateNgoRegistration, uploadNgoDocument } from '../../services/foodbridgeService';
import { StatusBadge } from '../../components/common/StatusBadge';

export const NgoVerificationPage: React.FC = () => {
  const { user, db, refreshDb } = useAuth();
  const ngo = db.ngoProfiles.find((n) => n.user_id === user?.id);

  const [orgName, setOrgName] = useState(ngo?.organisation_name || '');
  const [orgType, setOrgType] = useState(ngo?.organisation_type || 'Orphanage');
  const [regNum, setRegNum] = useState(ngo?.registration_number || '');
  const [address, setAddress] = useState(ngo?.full_address || '');
  const [saved, setSaved] = useState(false);

  if (!user || !ngo) return null;

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateNgoRegistration(user.id, {
      organisation_name: orgName,
      organisation_type: orgType,
      registration_number: regNum,
      full_address: address,
    });
    await refreshDb();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleFileUpload = async (
    docType: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadNgoDocument(user.id, docType, file);
    await refreshDb();
  };

  const docTypes: {
    key: 'REGISTRATION_CERTIFICATE' | 'ID_PROOF' | 'ADDRESS_PROOF';
    label: string;
  }[] = [
    { key: 'REGISTRATION_CERTIFICATE', label: 'NGO Registration Certificate' },
    { key: 'ID_PROOF', label: 'Authorised Person ID Proof' },
    { key: 'ADDRESS_PROOF', label: 'Organisation Address Proof' },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B]">NGO Registration & Verification</h1>
          <p className="text-sm text-[#68746C]">
            Submit organisation details and compliance documents for Admin approval.
          </p>
        </div>
        <StatusBadge status={ngo.verification_status} size="md" />
      </div>

      {ngo.verification_status === 'REJECTED' && ngo.rejection_reason && (
        <div className="p-4 rounded-xl bg-[#FDECEC] text-[#DC4545] text-sm">
          <strong>Rejection Reason:</strong> {ngo.rejection_reason}
        </div>
      )}

      <form onSubmit={handleSaveDetails} className="fb-card p-6 space-y-4">
        <h2 className="text-base font-bold text-[#17231B]">Organisation Information</h2>
        {saved && (
          <div className="p-3 rounded-xl bg-[#E6F5E9] text-[#075C27] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Organisation details updated.</span>
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Organisation Name</label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Organisation Type</label>
            <select
              value={orgType}
              onChange={(e) => setOrgType(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5] bg-white"
            >
              <option value="Orphanage">Orphanage</option>
              <option value="Shelter">Shelter</option>
              <option value="Welfare Trust">Welfare Trust</option>
              <option value="Community Kitchen">Community Kitchen</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Registration Number</label>
            <input
              type="text"
              required
              value={regNum}
              onChange={(e) => setRegNum(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Full Address</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E4EBE5]"
            />
          </div>
        </div>
        <button type="submit" className="fb-btn-primary px-5 py-2 text-xs">
          Save Details
        </button>
      </form>

      <div className="fb-card p-6 space-y-4">
        <h2 className="text-base font-bold text-[#17231B]">Verification Documents</h2>
        <div className="space-y-3">
          {docTypes.map((dt) => {
            const uploaded = ngo.documents?.find((d) => d.document_type === dt.key);
            return (
              <div
                key={dt.key}
                className="p-4 rounded-xl border border-[#E4EBE5] bg-[#F7FAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#168A36]" />
                  <div>
                    <p className="text-sm font-semibold text-[#17231B]">{dt.label}</p>
                    <p className="text-xs text-[#68746C]">
                      {uploaded ? `Uploaded: ${uploaded.file_name}` : 'Not uploaded yet'}
                    </p>
                  </div>
                </div>
                <label className="fb-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploaded ? 'Replace File' : 'Upload PDF/Image'}</span>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    onChange={(e) => handleFileUpload(dt.key, e)}
                    className="hidden"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
