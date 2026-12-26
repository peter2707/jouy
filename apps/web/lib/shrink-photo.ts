const MAX_SIDE = 1600;
/** For lists: sharp on a phone, at about a tenth of the size. */
const SMALL_SIDE = 640;
const PROFILE_SIDE = 512;

/**
 * Redraws a photo as a JPEG of at most 1600 pixels a side. That makes uploads quick on a phone
 * connection, and leaves out hidden details such as the GPS position where it was taken. Also makes
 * a small copy for lists.
 */
export async function shrinkPhoto(file: File): Promise<{ full: Blob; small: Blob }> {
  const image = await createImageBitmap(file);
  const longest = Math.max(image.width, image.height);
  const at = (side: number, quality?: number) =>
    redraw(image, 0, 0, image.width, image.height, Math.min(1, side / longest), quality);
  const full = await at(MAX_SIDE);
  const small = await at(SMALL_SIDE, 0.7);
  image.close();
  return { full, small };
}

/** The middle of a photo as a small square, for a profile picture. */
export async function squarePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const scale = Math.min(1, PROFILE_SIDE / side);
  const left = (image.width - side) / 2;
  const top = (image.height - side) / 2;
  const photo = await redraw(image, left, top, side, side, scale);
  image.close();
  return photo;
}

/** Draws one part of an image as a new JPEG. */
function redraw(
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  scale: number,
  quality = 0.85,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser cannot resize photos');
  }
  // JPEG has no transparency, so see-through areas would turn black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not save the photo'))),
      'image/jpeg',
      quality,
    );
  });
}
