const MAX_SIDE = 1600;
const PROFILE_SIDE = 512;

/**
 * Redraws a photo as a JPEG of at most 1600 pixels a side. That makes uploads quick on a phone
 * connection, and leaves out hidden details such as the GPS position where it was taken.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  return redraw(image, 0, 0, image.width, image.height, scale);
}

/** The middle of a photo as a small square, for a profile picture. */
export async function squarePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const scale = Math.min(1, PROFILE_SIDE / side);
  return redraw(image, (image.width - side) / 2, (image.height - side) / 2, side, side, scale);
}

/** Draws one part of an image as a new JPEG. */
function redraw(
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
  scale: number,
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
  image.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not save the photo'))),
      'image/jpeg',
      0.85,
    );
  });
}
