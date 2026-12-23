import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Printer,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FileText,
  ShieldCheck,
  ExternalLink,
  FileSignature,
  Eraser,
  CheckCircle2,
} from 'lucide-react';
import { Button, toast } from '@/shared/ui';
import { useDocumentPreview } from '@/shared/utils/documentBlob';
import { ContractDocument } from './ContractDocument';
import { billingService } from '../services/billing.service';

interface ContractPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  contract: any;
  onSignClick?: () => void;
  onDownloadPdf?: () => void;
  onContractUpdated?: (updated: any) => void;
}

export const ContractPreviewModal: React.FC<ContractPreviewModalProps> = ({
  isOpen,
  onClose,
  contract,
  onDownloadPdf,
  onContractUpdated,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [activeTab, setActiveTab] = useState<'a4' | 'html'>('a4');

  // Local copy of contract so signed state renders immediately in viewer
  const [currentContract, setCurrentContract] = useState<any>(contract);

  // Signing Dialog State
  const [showSignDialog, setShowSignDialog] = useState<boolean>(false);
  const [signingStep, setSigningStep] = useState<'FORM' | 'OTP'>('FORM');
  const [signerName, setSignerName] = useState<string>('');
  const [signerTitle, setSignerTitle] = useState<string>('General Director');
  const [signerEmail, setSignerEmail] = useState<string>('');
  const [termsAgreed, setTermsAgreed] = useState<boolean>(false);
  const [signingLoading, setSigningLoading] = useState<boolean>(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [otpError, setOtpError] = useState<string>('');
  const [otpCooldown, setOtpCooldown] = useState<number>(0);
  const [otpInfo, setOtpInfo] = useState<{
    channel: 'SMS' | 'EMAIL';
    maskedTarget: string;
    registeredPhone?: string;
  } | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setCurrentContract(contract);
    if (contract?.customer) {
      const rep = contract.customer.representativeName;
      // Default legal name if rep looks like username
      if (rep && !/^[a-z0-9_]{3,20}$/i.test(rep.trim())) {
        setSignerName(rep);
      } else {
        setSignerName('Truong Minh Khoi');
      }
      if (contract.customer.representativeTitle) {
        setSignerTitle(contract.customer.representativeTitle);
      }
      if (contract.customer.contactEmail) {
        setSignerEmail(contract.customer.contactEmail);
      }
    }
  }, [contract]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSignDialog) {
          setShowSignDialog(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose, showSignDialog]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (!showSignDialog) {
      setSigningStep('FORM');
      setOtpCode('');
      setOtpError('');
      setOtpInfo(null);
    }
  }, [showSignDialog]);

  const documentId = isOpen && activeTab === 'html' ? currentContract?.id || currentContract?._id : undefined;
  const preview = useDocumentPreview(documentId, billingService.getContractPreviewBlob);

  // Canvas coordinate mapping with resolution scaling
  const getCanvasCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: Math.round((clientX - rect.left) * scaleX),
      y: Math.round((clientY - rect.top) * scaleY),
    };
  };

  // Canvas drawing handlers for signature
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCanvasCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e, canvas);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl('');
  };

  const requestSigningOtp = async (contractId: string) => {
    const res = await billingService.requestCustomerSigningOtp(contractId);
    setOtpInfo({
      channel: res.channel,
      maskedTarget: res.maskedTarget,
      registeredPhone: res.registeredPhone,
    });
    setOtpCooldown(res.retryAfterSeconds || 60);
    setOtpError('');
    setSigningStep('OTP');
    if (res.sent) {
      toast.info(
        res.channel === 'SMS'
          ? `A 6-digit OTP has been sent via SMS to ${res.maskedTarget}.`
          : `A 6-digit OTP has been sent to ${res.maskedTarget}.`,
        { title: 'OTP Verification Required', duration: 6000 },
      );
    } else {
      toast.info(`Please wait ${res.retryAfterSeconds}s before requesting another OTP, or enter the code already sent to ${res.maskedTarget}.`);
    }
  };

  const handleExecuteSigning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signerName.trim() || !signerEmail.trim() || !termsAgreed) {
      toast.warning('Please enter full name, title, email and confirm contract signing terms.');
      return;
    }

    if (!signerName.trim().includes(' ') && /^[a-z0-9_]{3,25}$/i.test(signerName.trim())) {
      toast.warning('Please enter the full legal name of the representative (e.g. Truong Minh Khoi), do not use a username.');
      return;
    }

    const contractId = currentContract?.id || currentContract?._id;
    if (!contractId) return;

    try {
      setSigningLoading(true);
      await requestSigningOtp(contractId);
    } catch (err: any) {
      console.error('[ContractPreviewModal] OTP request failed:', err);
      toast.error(err?.message || 'Unable to send OTP verification code. Please try again.', {
        title: 'OTP Delivery Failed',
      });
    } finally {
      setSigningLoading(false);
    }
  };

  const handleConfirmOtpAndSign = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError('Please enter the 6-digit OTP code.');
      return;
    }

    const contractId = currentContract?.id || currentContract?._id;
    if (!contractId) return;

    try {
      setSigningLoading(true);
      setOtpError('');
      await billingService.signCustomerContract(contractId, {
        signerName: signerName.trim(),
        signerTitle: signerTitle.trim() || 'General Director',
        signerEmail: signerEmail.trim(),
        authMethod: otpInfo?.channel === 'SMS' ? 'Enterprise SMS OTP + SHA-256' : 'Enterprise Email OTP + SHA-256',
        otpCode: cleanOtp,
        ...(signatureDataUrl ? { signatureImageUrl: signatureDataUrl } : {}),
      });

      // The signature is already stored: close the dialog right away and refresh the details afterwards.
      setShowSignDialog(false);
      setSigningLoading(false);
      toast.success('Digital signature verified with OTP! The contract is now legally binding and bank transfer information is ready.', {
        title: 'Signing Successful',
        duration: 6000,
      });
      try {
        const updated = await billingService.getContractDetail(contractId);
        setCurrentContract(updated);
        onContractUpdated?.(updated);
      } catch (refreshError) {
        console.error('[ContractPreviewModal] Refresh after signing failed:', refreshError);
        toast.error('The contract was signed, but its details could not be refreshed. Please reload the page.', {
          title: 'Refresh Failed',
        });
      }
    } catch (err: any) {
      console.error('[ContractPreviewModal] Signing failed:', err);
      const detailMessages = Array.isArray(err?.details)
        ? err.details
            .map((d: any) => (typeof d === 'string' ? d : d?.messageEn || d?.messageVi || d?.message))
            .filter(Boolean)
        : [];
      const errorText =
        detailMessages.length > 0
          ? `${err.message} (${detailMessages.join('; ')})`
          : err.message || 'Contract digital signing failed. Please verify your OTP code.';
      setOtpError(errorText);
      toast.error(errorText, {
        title: 'Signing Failed',
      });
    } finally {
      setSigningLoading(false);
    }
  };

  if (!isOpen || !currentContract) return null;

  const contractNumber = currentContract.contractNumber || 'ALSM-CTR-2026-DRAFT';
  const isCustomerSigned =
    currentContract.signingStatus?.customer ||
    currentContract.signingProcess?.customerSigningStatus === 'SIGNED' ||
    ['Signed', 'Pending Payment', 'Payment Verification', 'Active', 'Completed'].includes(
      currentContract.contractStatus || currentContract.status,
    );

  const handlePrint = () => {
    window.print();
  };

  const setFitWidth = () => {
    const containerWidth = window.innerWidth - 64;
    const targetScale = Math.min(130, Math.max(60, Math.round((containerWidth / 820) * 100)));
    setZoomLevel(targetScale);
  };

  const modalContent = (
    <div
      className="fixed inset-0 top-0 left-0 right-0 bottom-0 w-screen h-screen m-0 p-0 z-[999999] flex flex-col bg-slate-950 overflow-hidden"
      style={{ margin: 0, padding: 0 }}
    >
      {/* ───────────────────────────────────────────────────────────── */}
      {/* APPLICATION TOOLBAR — 100% COVERAGE AT TOP */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xl select-none z-10">
        {/* Left: Contract Identity */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-white tracking-wide">
                {contractNumber}
              </span>
              {isCustomerSigned ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Fully Signed (Both Parties)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Pending Party B Signature
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate max-w-sm sm:max-w-md">
              {currentContract.title || 'SERVICE CONTRACT: SOFTWARE SYSTEM MODERNIZATION'}
            </p>
          </div>
        </div>

        {/* Center: View Switcher */}
        <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('a4')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'a4'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            A4 Contract Document
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('html')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'html'
                ? 'bg-primary text-white font-semibold shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Server HTML Version
          </button>
        </div>

        {/* Right: Controls & Actions */}
        <div className="flex items-center gap-2">
          {activeTab === 'a4' && (
            <div className="hidden md:flex items-center gap-1 bg-slate-800 rounded-lg px-2 py-1 border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
                className="p-1 text-slate-400 hover:text-white transition rounded"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-11 text-center font-mono text-slate-200">{zoomLevel}%</span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
                className="p-1 text-slate-400 hover:text-white transition rounded"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel(100)}
                className="px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-white border-l border-slate-700 ml-1"
                title="100% Size"
              >
                100%
              </button>
              <button
                type="button"
                onClick={setFitWidth}
                className="p-1 text-slate-400 hover:text-white transition rounded"
                title="Fit Screen Width"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white h-8"
          >
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            In
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onDownloadPdf}
            className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white h-8"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Download PDF</span>
          </Button>

          {!isCustomerSigned && (
            <Button
              size="sm"
              onClick={() => setShowSignDialog(true)}
              className="bg-primary hover:bg-primary-hover text-white font-semibold text-xs h-8 shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
              Sign Contract Now
            </Button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition ml-1 cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* DOCUMENT VIEW AREA */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto bg-slate-900/90 p-4 sm:p-8 flex justify-center">
        {activeTab === 'a4' && (
          <div
            className="flex flex-col items-center w-full transition-transform duration-150 origin-top pb-16"
            style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
          >
            <ContractDocument
              contract={currentContract}
              showWatermark={false}
              onCustomerSign={() => setShowSignDialog(true)}
            />
          </div>
        )}

        {/* Tab Xem Server HTML Version */}
        {activeTab === 'html' && (
          <div className="w-full max-w-4xl bg-white rounded-lg shadow-2xl overflow-hidden min-h-[900px] flex flex-col my-4 pb-12">
            <div className="p-3 bg-neutral-100 border-b border-neutral-300 flex items-center justify-between text-xs text-neutral-600">
              <span>Synchronized from Backend: Enterprise Contract Formal HTML Template</span>
              {preview?.url && (
                <a href={preview.url} download="ALSM-Contract.html" className="inline-flex items-center gap-1 text-link hover:underline font-semibold">
                  Download HTML <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            {documentId && !preview ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-500">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
                <span>Loading full HTML document from backend...</span>
              </div>
            ) : preview?.url ? (
              <iframe
                src={preview.url}
                sandbox=""
                title="Contract Server Preview"
                className="w-full flex-1 min-h-[900px] border-none"
              />
            ) : (
              <div className="p-12 text-center text-red-500">{preview?.error ?? 'No contract document is available.'}</div>
            )}
          </div>
        )}
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* DIRECT IN-MODAL ELECTRONIC SIGNING DIALOG FOR PARTY B */}
      {/* ───────────────────────────────────────────────────────────── */}
      {showSignDialog && (
        <div className="fixed inset-0 z-[1000000] flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl lg:max-w-3xl w-full p-6 sm:p-8 space-y-5 text-slate-800 my-auto max-h-[95vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <FileSignature className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900 tracking-tight">
                    Electronic Contract Signing (Party B)
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Digital signature verification & legal commitment under Electronic Transactions Law
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSignDialog(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {signingStep === 'FORM' ? (
              <form noValidate onSubmit={handleExecuteSigning} className="space-y-4 sm:space-y-5 text-sm">
                {/* Signer Name & Signer Title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5 text-xs sm:text-sm">
                      Authorized Representative Full Name *
                    </label>
                    <input
                      type="text"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      required
                      placeholder="e.g. Truong Minh Khoi"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-focus font-medium text-sm"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      Full legal name, do not use username
                    </p>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5 text-xs sm:text-sm">
                      Signer Title / Position *
                    </label>
                    <input
                      type="text"
                      value={signerTitle}
                      onChange={(e) => setSignerTitle(e.target.value)}
                      required
                      placeholder="e.g. General Director"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-focus font-medium text-sm"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5 text-xs sm:text-sm">
                    Work Email for Signed Copy & Invoices *
                  </label>
                  <input
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    required
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-focus font-medium text-sm"
                  />
                </div>

                {/* Generous Signature Canvas Drawing Area */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <label className="font-semibold text-slate-800 text-xs sm:text-sm">
                        Draw Digital Signature (Expanded Canvas)
                      </label>
                      {signatureDataUrl && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Signature recorded
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1.5 font-medium px-2.5 py-1 rounded-lg hover:bg-red-50 transition cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" /> Clear & Redraw
                    </button>
                  </div>

                  <div className="border-2 border-dashed border-slate-300 hover:border-blue-400 transition-colors rounded-2xl bg-slate-50/70 p-2 relative touch-none shadow-inner">
                    <canvas
                      ref={canvasRef}
                      width={960}
                      height={320}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-52 sm:h-60 bg-white rounded-xl cursor-crosshair block shadow-xs"
                    />

                    {/* Guide line inside canvas (Signing Baseline) */}
                    <div className="absolute left-6 right-6 bottom-8 pointer-events-none flex items-center justify-between border-b border-dashed border-slate-300 pb-1">
                      <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        ✍️ Sign along this line
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Party B Representative / Signatory
                      </span>
                    </div>

                    {!signatureDataUrl && (
                      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-400 text-xs sm:text-sm gap-1 pb-6">
                        <FileSignature className="w-8 h-8 text-slate-300 mb-1" />
                        <span className="font-medium text-slate-500">Use mouse, stylus, or touch to draw signature</span>
                        <span className="text-xs text-slate-400">Expanded canvas for easy signing</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Confirmation check */}
                <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="modal-terms-check"
                    checked={termsAgreed}
                    onChange={(e) => setTermsAgreed(e.target.checked)}
                    required
                    className="mt-1 rounded-md border-slate-300 text-blue-600 focus:ring-focus cursor-pointer w-4 h-4"
                  />
                  <label htmlFor="modal-terms-check" className="text-xs sm:text-sm text-slate-700 leading-relaxed cursor-pointer select-none">
                    I confirm that I am an authorized representative of Party B, have reviewed the full contract, and agree to officially sign electronically with SHA-256 cryptographic proof.
                  </label>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowSignDialog(false)}
                    disabled={signingLoading}
                    className="h-10 sm:h-11 px-5 text-sm"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={signingLoading || !termsAgreed}
                    className="h-10 sm:h-11 bg-primary hover:bg-primary-hover text-white font-bold text-sm px-6 rounded-xl shadow-md cursor-pointer"
                  >
                    {signingLoading ? (
                      'Sending OTP...'
                    ) : (
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> Confirm & Sign Digitally Now
                      </span>
                    )}
                  </Button>
                </div>
              </form>
            ) : (
              <form noValidate onSubmit={handleConfirmOtpAndSign} className="space-y-5 text-sm">
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 space-y-1.5">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>Verify contract signing OTP</span>
                  </div>
                  <p className="text-xs sm:text-sm text-blue-800 leading-relaxed">
                    {otpInfo?.channel === 'SMS' ? (
                      <>
                        The 6-digit OTP has been sent by SMS to your registered phone number{' '}
                        <strong className="font-mono">{otpInfo.maskedTarget}</strong>.
                      </>
                    ) : (
                      <>
                        The 6-digit OTP has been sent to{' '}
                        <strong className="font-mono">{otpInfo?.maskedTarget}</strong>
                        {otpInfo?.registeredPhone
                          ? ` (SMS gateway is not configured for registered phone ${otpInfo.registeredPhone})`
                          : ''}.
                      </>
                    )}
                  </p>
                </div>

                <div>
                  <label htmlFor="contract-signing-otp-0" className="block font-semibold text-slate-700 mb-2.5 text-xs sm:text-sm">
                    Enter the 6-digit OTP *
                  </label>
                  <div
                    className="flex items-center justify-center gap-2 sm:gap-3"
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                      if (!pasted) return;
                      e.preventDefault();
                      setOtpCode(pasted);
                      setOtpError('');
                      const targetIndex = Math.min(pasted.length, 5);
                      document.getElementById(`contract-signing-otp-${targetIndex}`)?.focus();
                    }}
                  >
                    {[0, 1, 2, 3, 4, 5].map((idx) => {
                      const digit = otpCode[idx] || '';
                      return (
                        <input
                          key={idx}
                          id={`contract-signing-otp-${idx}`}
                          aria-label={idx === 0 ? 'Enter the 6-digit OTP' : `OTP digit ${idx + 1}`}
                          type="text"
                          inputMode="numeric"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          maxLength={6}
                          autoFocus={idx === 0}
                          value={digit}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            setOtpError('');
                            if (raw.length > 1) {
                              const merged = (otpCode.slice(0, idx) + raw).replace(/\D/g, '').slice(0, 6);
                              setOtpCode(merged);
                              const nextIdx = Math.min(idx + raw.length, 5);
                              document.getElementById(`contract-signing-otp-${nextIdx}`)?.focus();
                              return;
                            }
                            const chars = otpCode.padEnd(6, ' ').split('');
                            chars[idx] = raw || ' ';
                            const nextCode = chars.join('').replace(/\s+/g, '').slice(0, 6);
                            setOtpCode(nextCode);
                            if (raw && idx < 5) {
                              document.getElementById(`contract-signing-otp-${idx + 1}`)?.focus();
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace') {
                              if (!digit && idx > 0) {
                                e.preventDefault();
                                const chars = otpCode.split('');
                                chars[idx - 1] = '';
                                setOtpCode(chars.join(''));
                                document.getElementById(`contract-signing-otp-${idx - 1}`)?.focus();
                              }
                            } else if (e.key === 'ArrowLeft' && idx > 0) {
                              e.preventDefault();
                              document.getElementById(`contract-signing-otp-${idx - 1}`)?.focus();
                            } else if (e.key === 'ArrowRight' && idx < 5) {
                              e.preventDefault();
                              document.getElementById(`contract-signing-otp-${idx + 1}`)?.focus();
                            }
                          }}
                          onFocus={(e) => e.currentTarget.select()}
                          className={`w-11 h-12 sm:w-12 sm:h-14 border-2 rounded-xl text-center text-xl sm:text-2xl font-mono font-bold transition-all focus:outline-none ${
                            digit
                              ? 'border-blue-500 bg-blue-50/40 text-slate-900'
                              : 'border-slate-300 bg-white text-slate-900'
                          } focus:border-primary focus:ring-2 focus:ring-primary/20`}
                        />
                      );
                    })}
                  </div>
                  {otpError && (
                    <p role="alert" className="mt-2 text-xs font-medium text-rose-600 text-center">{otpError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>The OTP is valid for 5 minutes.</span>
                  <button
                    type="button"
                    disabled={signingLoading || otpCooldown > 0}
                    onClick={() => {
                      const id = currentContract?.id || currentContract?._id;
                      if (id) {
                        setSigningLoading(true);
                        void requestSigningOtp(id)
                          .catch((err: any) => setOtpError(err?.message || 'Unable to resend the OTP.'))
                          .finally(() => setSigningLoading(false));
                      }
                    }}
                    className="font-semibold text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer"
                  >
                    {otpCooldown > 0 ? `Resend OTP in ${otpCooldown}s` : 'Resend OTP'}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSigningStep('FORM');
                      setOtpError('');
                    }}
                    disabled={signingLoading}
                    className="h-10 sm:h-11 px-5 text-sm"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={signingLoading || otpCode.trim().length !== 6}
                    className="h-10 sm:h-11 bg-primary hover:bg-primary-hover text-white font-bold text-sm px-6 rounded-xl shadow-md cursor-pointer"
                  >
                    {signingLoading ? (
                      'Verifying OTP & Signing...'
                    ) : (
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> Confirm OTP &amp; Sign Contract
                      </span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};

export default ContractPreviewModal;

