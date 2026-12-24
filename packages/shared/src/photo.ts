import { z } from 'zod';

export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const addPhotoSchema = z.object({ photoId: z.uuid() });
export type AddPhotoInput = z.infer<typeof addPhotoSchema>;

/** Where the browser uploads one photo to. The link works once, for a few minutes. */
export interface PhotoUpload {
  photoId: string;
  uploadUrl: string;
}

export interface Photo {
  id: string;
  /** Works for about an hour. */
  url: string;
}
