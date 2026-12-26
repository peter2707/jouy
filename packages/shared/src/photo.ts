import { z } from 'zod';

export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** The small copy for lists. The browser makes it at about 60 KB. */
export const MAX_SMALL_PHOTO_BYTES = 300 * 1024;

export const addPhotoSchema = z.object({ photoId: z.uuid() });
export type AddPhotoInput = z.infer<typeof addPhotoSchema>;

/** Where the browser uploads one photo to. The link works once, for a few minutes. */
export interface PhotoUpload {
  photoId: string;
  uploadUrl: string;
}

export interface TaskPhotoUpload extends PhotoUpload {
  /** For the small copy. */
  smallUploadUrl: string;
}

export interface Photo {
  id: string;
  /** Works for about an hour, like the small one. */
  url: string;
  /** The small copy, or the full photo if it has none. */
  smallUrl: string;
}
