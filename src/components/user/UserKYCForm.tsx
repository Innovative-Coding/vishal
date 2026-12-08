import { useState } from "react";
import type { FormEvent } from "react";
import { submitUserKYC } from "@/api/authApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { PDFDocument } from "pdf-lib";
import type { UserProfile } from "@/auth/AuthContext";
import { FileCheck2, LockKeyhole, ShieldCheck, UploadCloud } from "lucide-react";

type KYCFormData = {
  aadhaar_file?: File;
  pan_file?: File;
  selfie_file?: File;
};

type UserKYCFormProps = {
  onSuccess: (user: UserProfile) => void;
  onError: (message: string) => void;
  currentKycStatus?: string;
};

const MAX_FILE_SIZE = 50 * 1024;
const ALLOWED_PDF_FORMAT = "application/pdf";

const isImageFile = (file: File) => file.type.startsWith("image/");

const UserKYCForm = ({ onSuccess, onError, currentKycStatus }: UserKYCFormProps) => {
  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [compressionStatus, setCompressionStatus] = useState<Record<string, string>>({});
  const [isCompressing, setIsCompressing] = useState<Record<string, boolean>>({});
  const [kycData, setKycData] = useState<KYCFormData>({
  });

  const compressImage = (file: File, quality = 0.8, maxWidth = 1200): Promise<File> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const img = new Image();

      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              reject(new Error("Compression failed"));
            }
          },
          file.type,
          quality,
        );
      };

      img.onerror = () => reject(new Error("Image loading failed"));
      img.src = URL.createObjectURL(file);
    });
  };

  const compressPDF = async (file: File): Promise<File> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const compressedPdfBytes = await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false });
      return new File([compressedPdfBytes as BlobPart], file.name, {
        type: "application/pdf",
        lastModified: Date.now(),
      });
    } catch {
      return file;
    }
  };

  const autoCompressFile = async (file: File, fieldName: string): Promise<File> => {
    const originalSize = file.size;
    let compressedFile = file;
    let quality = 0.9;
    const maxIterations = 5;

    setIsCompressing((prev) => ({ ...prev, [fieldName]: true }));
    setCompressionStatus((prev) => ({ ...prev, [fieldName]: "Compressing..." }));

    try {
      if (isImageFile(file)) {
        for (let i = 0; i < maxIterations && compressedFile.size > MAX_FILE_SIZE; i += 1) {
          compressedFile = await compressImage(file, quality, 1200 - i * 200);
          quality = Math.max(0.5, quality - 0.1);
        }
      } else if (file.type === ALLOWED_PDF_FORMAT) {
        compressedFile = await compressPDF(file);
      }

      const ratio = ((originalSize - compressedFile.size) / originalSize) * 100;
      setCompressionStatus((prev) => ({
        ...prev,
        [fieldName]: compressedFile.size < originalSize ? `Compressed: ${ratio.toFixed(1)}% smaller` : "File size OK",
      }));
      return compressedFile;
    } catch (error) {
      setCompressionStatus((prev) => ({ ...prev, [fieldName]: "Compression failed" }));
      throw error;
    } finally {
      setIsCompressing((prev) => ({ ...prev, [fieldName]: false }));
    }
  };

  const validateFile = (file: File | undefined, fieldName: string, format: "pdf" | "image_or_pdf" | "image", maxSize = MAX_FILE_SIZE) => {
    if (!file) return null;
    if (file.size > maxSize) {
      return `${fieldName} must be 200 KB or smaller (current ${(file.size / 1024).toFixed(2)} KB)`;
      return `${fieldName} must be 50 KB or smaller (current ${((file?.size ?? 0) / 1024).toFixed(2)} KB)`;
    }
    const validType = format === "pdf"
      ? file.type === ALLOWED_PDF_FORMAT
      : format === "image_or_pdf"
        ? file.type === ALLOWED_PDF_FORMAT || isImageFile(file)
        : isImageFile(file);
    if (!validType) {
      const description = format === "pdf" ? "a PDF file" : format === "image_or_pdf" ? "a PDF or an image file" : "an image file";
      return `${fieldName} must be ${description}`;
    }
    return null;
  };

  const handleFileChange = async (field: keyof KYCFormData, file: File | undefined) => {
    const newErrors = { ...validationErrors };
    if (file) {
      try {
        const compressed = await autoCompressFile(file, field);
        const fieldLabel = field === "aadhaar_file" ? "Aadhaar" : field === "pan_file" ? "PAN" : "Selfie";
        const errorMsg = validateFile(
          compressed,
          fieldLabel,
          field === "aadhaar_file" ? "pdf" : field === "pan_file" ? "image_or_pdf" : "image",
        );
        if (errorMsg) {
          newErrors[field] = errorMsg;
          setValidationErrors(newErrors);
          return;
        }
        delete newErrors[field];
        setValidationErrors(newErrors);
        setKycData((prev) => ({ ...prev, [field]: compressed }));
      } catch (error) {
        newErrors[field] = `Failed to process file: ${error instanceof Error ? error.message : "Unknown error"}`;
        setValidationErrors(newErrors);
      }
    } else {
      delete newErrors[field];
      setValidationErrors(newErrors);
      setKycData((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!kycData.aadhaar_file) {
      errors.aadhaar_file = "Aadhaar file is required";
    }
    if (!kycData.selfie_file) {
      errors.selfie_file = "Selfie photo is required";
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateForm()) {
      onError("Please fix validation errors before submitting.");
      return;
    }
    setLoading(true);
    try {
      const response = await submitUserKYC(kycData);
      onSuccess(response);
    } catch (err: unknown) {
      onError(getApiErrorMessage(err, "Failed to submit KYC. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "verified":
        return "text-emerald-700";
      case "pending":
        return "text-amber-700";
      case "failed":
        return "text-rose-700";
      default:
        return "text-slate-600";
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case "verified":
        return "User KYC Verified ✓";
      case "pending":
        return "User KYC Under Review";
      case "failed":
        return "User KYC Failed - Please resubmit";
      default:
        return "User KYC Not Submitted";
    }
  };

  const hasSubmittedKyc = Boolean(currentKycStatus && currentKycStatus !== "");

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_45px_rgba(23,32,51,0.08)]">
      <div className="h-1.5 bg-[#f45b1c]" />
      <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172033] text-white">
              <ShieldCheck size={22} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#f45b1c]">Account verification</p>
              <h3 className="mt-1 text-xl font-bold text-[#172033]">Verify your identity</h3>
              <p className="mt-1 text-sm text-slate-500">Securely submit your documents for account approval.</p>
            </div>
          </div>
          <span className={`w-fit rounded-full border border-current/15 bg-slate-50 px-3 py-1.5 text-xs font-bold ${getStatusColor(currentKycStatus)}`}>
            {getStatusText(currentKycStatus)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-3 text-xs text-slate-600 sm:px-7">
        <LockKeyhole size={14} className="text-[#f45b1c]" />
        Your documents are sent to protected private storage and reviewed by authorized staff only.
      </div>

      {currentKycStatus === "pending" && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          ⏳ Your KYC is under review. Please wait for admin approval.
        </div>
      )}

      {currentKycStatus === "verified" && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          ✓ Your user verification is complete.
        </div>
      )}

      {currentKycStatus === "failed" && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          ✗ Your KYC verification failed. You can resubmit your documents.
        </div>
      )}

      {hasSubmittedKyc ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-10 text-center">
          <p className="font-semibold text-slate-700">KYC documents have already been submitted.</p>
          <p className="mt-2 text-sm text-slate-500">
            Your current KYC status is shown above. Contact support if you need to update your account verification.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-7">
          <div className="rounded-xl border border-slate-200 p-4">
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]">
              <FileCheck2 size={16} className="text-[#f45b1c]" />
              Aadhaar document (PDF only) *
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => handleFileChange("aadhaar_file", e.target.files?.[0])}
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

          <div className="rounded-xl border border-slate-200 p-4">
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]"><UploadCloud size={16} className="text-[#f45b1c]" />PAN document <span className="font-normal text-slate-400">(optional, PDF or any image)</span></label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => handleFileChange("pan_file", e.target.files?.[0])}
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

          <div className="rounded-xl border border-slate-200 p-4">
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#172033]"><UploadCloud size={16} className="text-[#f45b1c]" />Selfie image *</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileChange("selfie_file", e.target.files?.[0])}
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

          <div className="space-y-1 rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm text-slate-700">
            <p className="font-semibold text-[#172033]">File requirements and auto-compression</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Maximum file size: 30 KB per document</li>
              <li>Files above 30 KB are automatically compressed, then validated again</li>
              <li>Aadhaar: PDF format only</li>
              <li>PAN: PDF or any image format</li>
              <li>Selfie: any image format</li>
            </ul>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#f45b1c] px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-[#d94c12] disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {loading ? "Submitting..." : "Submit User KYC"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default UserKYCForm;
