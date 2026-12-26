import { ManagedIdentityCredential } from '@azure/identity';
import {
  BlobSASPermissions,
  BlobServiceClient,
  type BlobGenerateSasUrlOptions,
  type UserDelegationKey,
} from '@azure/storage-blob';
import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MAX_PHOTO_BYTES } from '@jouy/shared';

// Every JPEG file starts with these bytes.
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);

const MINUTE = 60 * 1000;
const UPLOAD_LINK_LIFE = 10 * MINUTE;
const VIEW_LINK_LIFE = 60 * MINUTE;
const KEY_LIFE = 6 * 60 * MINUTE;

/**
 * Photos of tasks and people in Azure Blob Storage. The container is private, so browsers upload and view photos
 * through short-lived signed links, and the files never pass through the API.
 *
 * In Azure the links are signed with a key that our managed identity asks for, so no storage
 * password exists. Locally they are signed with Azurite's public test key.
 */
@Injectable()
export class PhotoStorage implements OnModuleInit {
  private readonly logger = new Logger(PhotoStorage.name);
  private readonly containerName = process.env.PHOTOS_CONTAINER ?? 'task-photos';
  private readonly local = Boolean(process.env.PHOTOS_CONNECTION_STRING);
  private readonly service = connect();
  private key?: { value: UserDelegationKey; expires: number };

  /** Azurite, used locally and on the home server, starts empty. In Azure, Terraform creates the container and its CORS rule. */
  async onModuleInit() {
    if (!this.local || !this.service) {
      return;
    }
    try {
      await this.service.setProperties({
        cors: [
          {
            allowedOrigins: process.env.WEB_ORIGIN ?? '*',
            allowedMethods: 'GET,PUT',
            allowedHeaders: '*',
            exposedHeaders: '',
            maxAgeInSeconds: 3600,
          },
        ],
      });
      await this.container().createIfNotExists();
    } catch (error) {
      this.logger.error('Photo storage is not running. Locally, start it with: pnpm dev:db', error);
    }
  }

  /** A link that can create this one file. It can't read, or replace a file that exists. */
  uploadUrl(path: string): Promise<string> {
    return this.sign(path, {
      permissions: BlobSASPermissions.parse('c'),
      expiresOn: new Date(Date.now() + UPLOAD_LINK_LIFE),
    });
  }

  viewUrl(path: string): Promise<string> {
    return this.sign(path, {
      permissions: BlobSASPermissions.parse('r'),
      expiresOn: new Date(Date.now() + VIEW_LINK_LIFE),
      // Always served as an image, whatever type the uploader claimed.
      contentType: 'image/jpeg',
    });
  }

  /** The size and first bytes of an uploaded file, or null if there isn't one. */
  private async inspect(path: string): Promise<{ size: number; start: Buffer } | null> {
    const blob = this.container().getBlobClient(path);
    if (!(await blob.exists())) {
      return null;
    }
    const size = (await blob.getProperties()).contentLength ?? 0;
    const start = size > 0 ? await blob.downloadToBuffer(0, Math.min(size, 3)) : Buffer.alloc(0);
    return { size, start };
  }

  /** Checks what someone really uploaded, whatever they claimed. Deletes anything else. */
  async requireJpeg(path: string): Promise<void> {
    if (!(await this.inspect(path))) {
      throw new BadRequestException('Upload the photo first');
    }
    if (!(await this.isJpeg(path, MAX_PHOTO_BYTES))) {
      throw new BadRequestException('Photos must be JPEG files of 5 MB or less');
    }
  }

  /** Whether a real JPEG of at most this size is there. Deletes anything else. */
  async isJpeg(path: string, maxBytes: number): Promise<boolean> {
    const file = await this.inspect(path);
    if (!file) {
      return false;
    }
    const good = file.size <= maxBytes && file.start.equals(JPEG_START);
    if (!good) {
      await this.delete(path);
    }
    return good;
  }

  /** Deletes files nothing points to any more. One left behind can't be reached by anyone. */
  async deleteAll(paths: string[]): Promise<void> {
    const results = await Promise.allSettled(paths.map((path) => this.delete(path)));
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error('Could not delete a photo file', result.reason);
      }
    }
  }

  async delete(path: string): Promise<void> {
    await this.container().getBlobClient(path).deleteIfExists();
  }

  private container() {
    if (!this.service) {
      this.logger.error('Set PHOTOS_STORAGE_ACCOUNT, or PHOTOS_CONNECTION_STRING for local use');
      throw new ServiceUnavailableException('Photos are unavailable');
    }
    return this.service.getContainerClient(this.containerName);
  }

  private async sign(path: string, options: BlobGenerateSasUrlOptions): Promise<string> {
    const blob = this.container().getBlobClient(path);
    if (!this.local) {
      return blob.generateUserDelegationSasUrl(options, await this.delegationKey());
    }
    const url = await blob.generateSasUrl(options);
    // On the home server, visitors reach the storage through our own address.
    const publicUrl = process.env.PHOTOS_PUBLIC_URL;
    return publicUrl ? url.replace(this.service!.url.replace(/\/$/, ''), publicUrl) : url;
  }

  // Asking Azure for a key takes a network call, so one key signs many links. It must outlive them.
  private async delegationKey(): Promise<UserDelegationKey> {
    const now = Date.now();
    if (!this.key || this.key.expires - now < VIEW_LINK_LIFE + 5 * MINUTE) {
      const expires = now + KEY_LIFE;
      // Starts a little early, in case the clocks differ.
      const value = await this.service!.getUserDelegationKey(
        new Date(now - 5 * MINUTE),
        new Date(expires),
      );
      this.key = { value, expires };
    }
    return this.key.value;
  }
}

function connect(): BlobServiceClient | null {
  const { PHOTOS_CONNECTION_STRING, PHOTOS_STORAGE_ACCOUNT, AZURE_CLIENT_ID } = process.env;
  if (PHOTOS_CONNECTION_STRING) {
    return BlobServiceClient.fromConnectionString(PHOTOS_CONNECTION_STRING);
  }
  if (PHOTOS_STORAGE_ACCOUNT && AZURE_CLIENT_ID) {
    return new BlobServiceClient(
      `https://${PHOTOS_STORAGE_ACCOUNT}.blob.core.windows.net`,
      new ManagedIdentityCredential({ clientId: AZURE_CLIENT_ID }),
    );
  }
  return null;
}
