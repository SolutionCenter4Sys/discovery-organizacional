import {
  fsDeleteObject,
  fsDownloadObject,
  fsUploadObject,
} from "@/lib/storage/filesystem-storage";
import {
  deleteObject as s3DeleteObject,
  downloadObject as s3DownloadObject,
  uploadObject as s3UploadObject,
} from "@/lib/storage/s3-client";
import { buildFileKey } from "@/lib/storage/storage-keys";
import { getStorageBackend } from "@/lib/storage/storage-env";

export { buildFileKey };

export async function uploadObject(input: {
  key: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  if (getStorageBackend() === "s3") {
    return s3UploadObject(input);
  }
  return fsUploadObject(input);
}

export async function downloadObject(key: string): Promise<Buffer> {
  if (getStorageBackend() === "s3") {
    return s3DownloadObject(key);
  }
  return fsDownloadObject(key);
}

export async function deleteObject(key: string): Promise<void> {
  if (getStorageBackend() === "s3") {
    await s3DeleteObject(key);
    return;
  }
  await fsDeleteObject(key);
}
