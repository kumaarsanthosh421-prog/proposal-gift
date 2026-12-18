/**
 * Compress an image file client-side to at most maxWidth (default 1600px)
 * so uploads stay fast on mobile networks without losing visual clarity.
 */
export async function compressImage(
  file: File,
  maxWidth = 1600,
  quality = 0.84
): Promise<{ blob: Blob; extension: string; contentType: string }> {
  // Load image using object URL so large mobile camera photos decode cleanly
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Could not read image ${file.name}`));
      image.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.round(img.width * scale);
    const targetHeight = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const contentType = 'image/jpeg';
    const extension = 'jpg';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Image compression failed'));
        },
        contentType,
        quality
      );
    });

    return { blob, extension, contentType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
