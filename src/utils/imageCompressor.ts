import imageCompression from "browser-image-compression";

export interface ProcessedImage {
  id: string;
  file: File;
  preview: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  isPrimary: boolean;
}

export interface CompressionResult {
  file: File;
  originalSizeKB: number;
  compressedSizeKB: number;
  mimeType: string;
}

const MAX_INPUT_SIZE_MB = 10; // Allow up to 10MB input files
const MAX_COMPRESSED_SIZE_KB = 200; // Hard limit: 200KB max compressed size

export async function compressImage(file: File): Promise<CompressionResult> {
  const originalSizeKB = file.size / 1024;

  // Hard limit check for input size
  if (originalSizeKB > MAX_INPUT_SIZE_MB * 1024) {
    throw new Error(
      `Image size (${(originalSizeKB / 1024).toFixed(2)}MB) exceeds maximum allowed (${MAX_INPUT_SIZE_MB}MB)`
    );
  }

  let quality = 0.95;
  let compressedFile: File;
  let compressedSizeKB: number;

  // Iterative compression to ensure we stay under 200KB
  do {
    const options = {
      maxSizeMB: MAX_COMPRESSED_SIZE_KB / 1024, // Convert KB to MB
      maxWidthOrHeight: 2048,
      useWebWorker: true,
      fileType: "image/webp" as const,
      initialQuality: quality,
      alwaysKeepResolution: true,
      exifOrientation: 1,
    };

    compressedFile = await imageCompression(file, options);
    compressedSizeKB = compressedFile.size / 1024;

    // If still too large, reduce quality
    if (compressedSizeKB > MAX_COMPRESSED_SIZE_KB) {
      quality = Math.max(0.1, quality - 0.1); // Reduce quality by 10%, minimum 10%
    }
  } while (compressedSizeKB > MAX_COMPRESSED_SIZE_KB && quality > 0.1);

  // Final check - if still too large after max compression, reject
  if (compressedSizeKB > MAX_COMPRESSED_SIZE_KB) {
    throw new Error(
      `Unable to compress image below ${MAX_COMPRESSED_SIZE_KB}KB. Final size: ${compressedSizeKB.toFixed(1)}KB`
    );
  }

  return {
    file: compressedFile,
    originalSizeKB,
    compressedSizeKB,
    mimeType: "image/webp",
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}