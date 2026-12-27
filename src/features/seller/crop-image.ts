import type { NormalizedCropBox } from "./api";

/**
 * Crops a normalized [0..1] bounding box from a product/shelf photo onto an
 * offscreen canvas and returns a JPEG File ready to upload via `uploadsApi.uploadImage`.
 * Returns null if the image can't be loaded or the crop box covers nearly the full frame.
 */
export async function cropImageToFile(
  imageUrl: string,
  cropBox: NormalizedCropBox,
  fileName = "cropped-product.jpg"
): Promise<File | null> {
  // If the detected box already spans >= 88% of both dimensions, reuse the original image as-is.
  if (cropBox.width >= 0.88 && cropBox.height >= 0.88) {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(file);
    };
    const timer = setTimeout(() => finish(null), 10_000);

    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const natW = img.naturalWidth;
        const natH = img.naturalHeight;
        if (!natW || !natH) {
          finish(null);
          return;
        }

        // Add 4% breathing room around the detected product box.
        const padX = cropBox.width * 0.04;
        const padY = cropBox.height * 0.04;
        const x0 = Math.max(0, cropBox.x - padX);
        const y0 = Math.max(0, cropBox.y - padY);
        const x1 = Math.min(1, cropBox.x + cropBox.width + padX);
        const y1 = Math.min(1, cropBox.y + cropBox.height + padY);

        const sx = Math.min(Math.max(0, natW - 1), Math.floor(x0 * natW));
        const sy = Math.min(Math.max(0, natH - 1), Math.floor(y0 * natH));
        const sw = Math.max(1, Math.min(natW - sx, Math.floor((x1 - x0) * natW)));
        const sh = Math.max(1, Math.min(natH - sy, Math.floor((y1 - y0) * natH)));

        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(sw, sh));
        const dw = Math.max(1, Math.round(sw * scale));
        const dh = Math.max(1, Math.round(sh * scale));

        const canvas = document.createElement("canvas");
        canvas.width = dw;
        canvas.height = dh;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(null);
          return;
        }

        // White backdrop ensures transparent PNGs don't turn black when saved as JPEG.
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, dw, dh);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              finish(null);
              return;
            }
            finish(new File([blob], fileName, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.9
        );
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = imageUrl;
  });
}
