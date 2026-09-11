export const MAX_REVIEW_IMAGES = 4;
const MAX_DATA_URL_LENGTH = 1_400_000;

export function parseReviewImages(raw?: string | null, max = MAX_REVIEW_IMAGES): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && isAllowedReviewImage(item)).slice(0, max);
  } catch {
    return [];
  }
}

export function serializeReviewImages(images?: string[] | null, max = MAX_REVIEW_IMAGES) {
  return JSON.stringify((images ?? []).filter(isAllowedReviewImage).slice(0, max));
}

export function isAllowedReviewImage(value: string) {
  if (
    value.startsWith("data:image/jpeg;base64,") ||
    value.startsWith("data:image/png;base64,") ||
    value.startsWith("data:image/webp;base64,") ||
    value.startsWith("data:image/gif;base64,")
  ) {
    return value.length <= MAX_DATA_URL_LENGTH;
  }
  if (value.startsWith("/uploads/") && !value.includes("..") && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function fileToReviewImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const max = 1280;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not read image"));
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };
    image.src = objectUrl;
  });
}
