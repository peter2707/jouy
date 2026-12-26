/** Sends a photo straight to storage. The link itself is the permission, so no token is sent. */
export const sendPhoto = (uploadUrl: string, photo: Blob): Promise<Response> =>
  fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
    body: photo,
  });
