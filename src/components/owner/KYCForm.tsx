
import { useState } from "react";
import { submitKYC, submitUserKYC } from "@/api/authApi";
import { PDFDocument } from 'pdf-lib';
import type { UserProfile } from "@/auth/AuthContext";
import { FileCheck2, LockKeyhole, ShieldCheck, UploadCloud } from "lucide-react";

type KYCFormData = {
  aadhaar_file?: File;
  pan_file?: File;
  selfie_file?: File;
};

type KYCFormProps = {
  onSuccess: (user: UserProfile) => void;
  onError: (message: string) => void;
  currentKycStatus?: string;
  kycType?: "owner" | "user";
};

const MAX_FILE_SIZE = 50 * 1024; // 50 KB in bytes
const ALLOWED_PDF_FORMAT = "application/pdf";

const KYCForm = ({ onSuccess, onError, currentKycStatus, kycType = "owner" }: KYCFormProps) => {
  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [compressionStatus, setCompressionStatus] = useState<Record<string, string>>({});
  const [isCompressing, setIsCompressing] = useState<Record<string, boolean>>({});
  const [kycData, setKycData] = useState<KYCFormData>({
  });

  // Compress image using Canvas API
  const compressImage = (file: File, quality: number = 0.8, maxWidth: number = 1200): Promise<File> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions while maintaining aspect ratio
        let { width, height } = img;
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) {
            const compressedFile = new File([blob], file.name, {
              type: file.type,
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          } else {
            reject(new Error('Compression failed'));
          }
        }, file.type, quality);
      };

      img.onerror = () => reject(new Error('Image loading failed'));
      img.src = URL.createObjectURL(file);
    });
  };

  // Compress PDF by reducing image quality within the PDF
  const compressPDF = async (file: File): Promise<File> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);

      // Basic PDF optimization using pdf-lib's built-in optimization
      const compressedPdfBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
      });

      const compressedFile = new File([compressedPdfBytes as BlobPart], file.name, {
        type: 'application/pdf',
        lastModified: Date.now(),
      });

      return compressedFile;

    } catch {
      return file;
    }
  };

  // Auto-compress file to meet size requirements
  const autoCompressFile = async (file: File, fieldName: string): Promise<File> => {
    const originalSize = file.size;
    let compressedFile = file;
    let quality = 0.9; // Start with high quality
    const maxIterations = 5;

    setIsCompressing(prev => ({ ...prev, [fieldName]: true }));
    setCompressionStatus(prev => ({ ...prev, [fieldName]: "Compressing..." }));

    try {
      if (file.type.startsWith("image/")) {
        // Compress image
        for (let i = 0; i < maxIterations && compressedFile.size > MAX_FILE_SIZE; i++) {
          compressedFile = await compressImage(file, quality, 1200 - (i * 200));
          quality = Math.max(0.5, quality - 0.1); // Reduce quality gradually
        }
      } else if (file.type === ALLOWED_PDF_FORMAT) {
        // Compress PDF by reducing embedded image quality
        compressedFile = await compressPDF(file);
        
      }

      const compressionRatio = ((originalSize - compressedFile.size) / originalSize * 100).toFixed(1);
      setCompressionStatus(prev => ({
        ...prev,
        [fieldName]: compressedFile.size < originalSize ?
          `Compressed: ${compressionRatio}% smaller` :
          "File size OK"
      }));

      return compressedFile;
    } catch (error) {
      setCompressionStatus(prev => ({ ...prev, [fieldName]: "Compression failed" }));
      throw error;
    } finally {
      setIsCompressing(prev => ({ ...prev, [fieldName]: false }));
    }
  };

  const validateFile = (file: File | undefined, fieldName: string, allowedFormats: string[], maxSize: number = MAX_FILE_SIZE): string | null => {
    if (!file) return null;

    // Check file size
    if (file.size > maxSize) {
      return `${fieldName} file size must be less than or equal to ${maxSize / 1024}KB (current: ${(file.size / 1024).toFixed(2)}KB)`;
    }

    // Check file format
    const validFormat = allowedFormats.includes(file.type)
      || (allowedFormats.includes("image/*") && file.type.startsWith("image/"));
    if (!validFormat) {
      return `${fieldName} must be in format: ${allowedFormats.join(", ")}`;
    }

    return null;
  };

  const handleFileChange = async (field: keyof KYCFormData, file: File | undefined) => {
    const newErrors = { ...validationErrors };

    if (file) {
      try {
        // Auto-compress the file first
        const compressedFile = await autoCompressFile(file, field);

        // Validate the compressed file
        let allowedFormats = ["image/*"];
        let errorMsg: string | null = null;

        if (field === "aadhaar_file") {
          allowedFormats = [ALLOWED_PDF_FORMAT];
          errorMsg = validateFile(compressedFile, "Aadhaar", allowedFormats);

          // Show alert if wrong format
          if (compressedFile.type && compressedFile.type !== ALLOWED_PDF_FORMAT) {
            alert("⚠️ Aadhaar card must be in PDF format. Please upload a PDF file.");
            delete newErrors[field];
            setValidationErrors(newErrors);
            return;
          }
        } else if (field === "pan_file") {
          allowedFormats = ["image/*", ALLOWED_PDF_FORMAT];
          errorMsg = validateFile(compressedFile, "PAN", allowedFormats);
        } else if (field === "selfie_file") {
          allowedFormats = ["image/*"];
          errorMsg = validateFile(compressedFile, "Selfie", allowedFormats);
        }

        if (errorMsg) {
          newErrors[field] = errorMsg;
          setValidationErrors(newErrors);
          return;
        } else {
          delete newErrors[field];
          setValidationErrors(newErrors);
        }

        // Update the form data with compressed file
        setKycData((prev) => ({
          ...prev,
          [field]: compressedFile,
        }));

      } catch (error) {
        newErrors[field] = `Failed to process file: ${error instanceof Error ? error.message : 'Unknown error'}`;
        setValidationErrors(newErrors);
      }
    } else {
      // Clear compression status and errors when file is removed
      setCompressionStatus(prev => {
        const newStatus = { ...prev };
        delete newStatus[field];
        return newStatus;
      });
      setIsCompressing(prev => {
        const newCompressing = { ...prev };
        delete newCompressing[field];
        return newCompressing;
      });
      delete newErrors[field];
      setValidationErrors(newErrors);

      setKycData((prev) => ({
        ...prev,
        [field]: undefined,
      }));
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!kycData.aadhaar_file) {
      errors["aadhaar_file"] = "Aadhaar file is required";
    }

    // Selfie is required
    if (!kycData.selfie_file) {
      errors["selfie_file"] = "Selfie photo is required";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate form first
    if (!validateForm()) {
      onError("Please fix validation errors before submitting.");
      return;
    }

    setLoading(true);
    try {
      const submitFn = kycType === "user" ? submitUserKYC : submitKYC;
      const response = await submitFn(kycData);
      onSuccess(response);
    } catch (err: unknown) {
      type KycApiError = {
        response?: {
          data?: {
            detail?: string;
            error?: string;
          };
        };
      };

      const apiError = err as KycApiError;
      const errorMessage = apiError.response?.data?.detail
        ?? apiError.response?.data?.error
        ?? (err instanceof Error ? err.message : "Failed to submit KYC. Please try again.");

      onError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "verified":
        return "text-green-400";
      case "pending":
        return "text-yellow-400";
      case "failed":
        return "text-red-400";
      default:
        return "text-slate-400";
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case "verified":
        return "KYC Verified ✓";
      case "pending":
        return "KYC Under Review";
      case "failed":
        return "KYC Failed - Please resubmit";
      default:
        return "KYC Not Submitted";
    }
  };
  const hasSubmittedKyc = Boolean(currentKycStatus && currentKycStatus !== "");
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_45px_rgba(23,32,51,0.08)]">
      <div className="h-1.5 bg-[#f45b1c]" />
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
        <div className="flex gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172033] text-white"><ShieldCheck size={22} /></div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#f45b1c]">Owner verification</p>
            <h3 className="mt-1 text-xl font-bold text-[#172033]">
          {kycType === "user" ? "User KYC Verification" : "Owner KYC Verification"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">Verify your identity before creating properties and rooms.</p>
          </div>
        </div>
        <span className={`rounded-full border border-current/15 bg-slate-50 px-3 py-1.5 text-xs font-bold ${getStatusColor(currentKycStatus)}`}>
          {getStatusText(currentKycStatus)}
        </span>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-3 text-xs text-slate-600 sm:px-7"><LockKeyhole size={14} className="text-[#f45b1c]" />Documents are stored privately and reviewed only by authorized administrators.</div>

      {/* Show message if KYC is already verified or failed */}
      {currentKycStatus === "verified" && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          ✓ Your KYC has been verified! You can now create properties and rooms.
        </div>
      )}

      {currentKycStatus === "failed" && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          ✗ Your KYC verification failed. You can resubmit your documents for review.
        </div>
      )}

      {currentKycStatus === "pending" && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          ⏳ Your KYC is under review. You cannot create properties or rooms until it's verified. Please wait for admin approval.
        </div>
      )}

      {hasSubmittedKyc ? (
        <div className="mx-5 my-6 rounded-xl border border-slate-200 bg-slate-50 px-5 py-10 text-center sm:mx-7">
          <p className="font-semibold text-slate-700">KYC documents have already been submitted.</p>
          <p className="mt-2 text-sm text-slate-500">
            Your current KYC status is displayed above. You can contact support if you need to update your documents.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-7">
        {/* Aadhaar File */}
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]">
            <FileCheck2 size={16} className="text-[#f45b1c]" />Aadhaar document (PDF only) *
          </label>
          <input
            type="file"
            accept="application/pdf"
            onChange={e => handleFileChange("aadhaar_file", e.target.files?.[0])}
            disabled={isCompressing["aadhaar_file"]}
            className={`w-full rounded-lg border bg-slate-50 p-2.5 text-sm text-slate-600 file:mr-4 file:rounded-md file:border-0 file:bg-[#172033] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#f45b1c] disabled:opacity-50 ${validationErrors["aadhaar_file"] ? "border-rose-500" : "border-slate-300"}`}
          />
          {kycData.aadhaar_file && (
            <div className="mt-1 space-y-1">
              <p className="text-green-400 text-sm">✓ {kycData.aadhaar_file.name} ({(kycData.aadhaar_file.size / 1024).toFixed(2)}KB)</p>
              {isCompressing["aadhaar_file"] && (
                <p className="text-yellow-400 text-xs flex items-center">
                  <div className="w-3 h-3 border border-yellow-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                  Compressing...
                </p>
              )}
              {compressionStatus["aadhaar_file"] && !isCompressing["aadhaar_file"] && (
                <p className="text-blue-400 text-xs">{compressionStatus["aadhaar_file"]}</p>
              )}
            </div>
          )}
          {validationErrors["aadhaar_file"] && (
            <p className="text-red-400 text-sm mt-1">{validationErrors["aadhaar_file"]}</p>
          )}
        </div>

        {/* PAN File */}
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]"><UploadCloud size={16} className="text-[#f45b1c]" />PAN document <span className="font-normal text-slate-400">(optional, PDF or any image)</span></label>
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={e => handleFileChange("pan_file", e.target.files?.[0])}
            disabled={isCompressing["pan_file"]}
            className={`w-full rounded-lg border bg-slate-50 p-2.5 text-sm text-slate-600 file:mr-4 file:rounded-md file:border-0 file:bg-[#172033] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#f45b1c] disabled:opacity-50 ${validationErrors["pan_file"] ? "border-rose-500" : "border-slate-300"}`}
          />
          {kycData.pan_file && (
            <div className="mt-1 space-y-1">
              <p className="text-green-400 text-sm">✓ {kycData.pan_file.name} ({(kycData.pan_file.size / 1024).toFixed(2)}KB)</p>
              {isCompressing["pan_file"] && (
                <p className="text-yellow-400 text-xs flex items-center">
                  <div className="w-3 h-3 border border-yellow-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                  Compressing...
                </p>
              )}
              {compressionStatus["pan_file"] && !isCompressing["pan_file"] && (
                <p className="text-blue-400 text-xs">{compressionStatus["pan_file"]}</p>
              )}
            </div>
          )}
          {validationErrors["pan_file"] && (
            <p className="text-red-400 text-sm mt-1">{validationErrors["pan_file"]}</p>
          )}
        </div>

        {/* Selfie File */}
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]"><UploadCloud size={16} className="text-[#f45b1c]" />Selfie image *</label>
          <input
            type="file"
            accept="image/*"
            onChange={e => handleFileChange("selfie_file", e.target.files?.[0])}
            disabled={isCompressing["selfie_file"]}
            className={`w-full rounded-lg border bg-slate-50 p-2.5 text-sm text-slate-600 file:mr-4 file:rounded-md file:border-0 file:bg-[#172033] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#f45b1c] disabled:opacity-50 ${validationErrors["selfie_file"] ? "border-rose-500" : "border-slate-300"}`}
            required
          />
          {kycData.selfie_file && (
            <div className="mt-1 space-y-1">
              <p className="text-green-400 text-sm">✓ {kycData.selfie_file.name} ({(kycData.selfie_file.size / 1024).toFixed(2)}KB)</p>
              {isCompressing["selfie_file"] && (
                <p className="text-yellow-400 text-xs flex items-center">
                  <div className="w-3 h-3 border border-yellow-400 border-t-transparent rounded-full animate-spin mr-2"></div>
                  Compressing...
                </p>
              )}
              {compressionStatus["selfie_file"] && !isCompressing["selfie_file"] && (
                <p className="text-blue-400 text-xs">{compressionStatus["selfie_file"]}</p>
              )}
            </div>
          )}
          {validationErrors["selfie_file"] && (
            <p className="text-red-400 text-sm mt-1">{validationErrors["selfie_file"]}</p>
          )}
        </div>

        {/* Help Text */}
        <div className="space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-slate-700">
          <p className="font-semibold text-[#172033]">📋 File Requirements & Auto-Compression:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Files larger than 30KB are automatically compressed</li>
            <li>Aadhaar: PDF format only (structure optimized)</li>
            <li>PAN: JPG, PNG, or PDF (images auto-compressed)</li>
            <li>Selfie: JPG or PNG format only (auto-compressed)</li>
            <li>Compression maintains high quality while reducing file size</li>
            <li>PDF compression optimizes document structure</li>
          </ul>
          <p className="border-t border-orange-200 pt-2 font-medium text-[#172033]">⏱️ Your documents will be reviewed within 24-48 hours.</p>
        </div>

        {/* Submit Button */}
        <div className="pt-4 border-t border-slate-600">
          <button
            type="submit"
            disabled={loading}
            className="w-full px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-all duration-200 focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-slate-800"
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Submitting...
              </div>
            ) : (
              "Submit KYC Documents"
            )}
          </button>
        </div>
      </form>
      )}
    </div>
  );
};

export default KYCForm;