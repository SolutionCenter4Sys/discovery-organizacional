import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3Config } from "@/lib/storage/s3-env";
import { buildFileKey } from "@/lib/storage/storage-keys";

export { buildFileKey };

declare global {
  // eslint-disable-next-line no-var
  var _s3Client: S3Client | undefined;
  // eslint-disable-next-line no-var
  var _s3BucketEnsured: boolean | undefined;
}

function isBucketMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String(err.name) : "";
  if (name === "NotFound" || name === "NoSuchBucket") return true;
  const status =
    "$metadata" in err &&
    err.$metadata &&
    typeof err.$metadata === "object" &&
    "httpStatusCode" in err.$metadata
      ? err.$metadata.httpStatusCode
      : undefined;
  return status === 404;
}

export function getS3Client(): S3Client {
  if (globalThis._s3Client) return globalThis._s3Client;

  const config = getS3Config();
  globalThis._s3Client = new S3Client({
    endpoint: config.endpoint,
    region: "us-east-1",
    credentials: {
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
    },
    forcePathStyle: true,
  });
  return globalThis._s3Client;
}

/** Cria bucket se não existir (lazy, primeira operação de upload). */
export async function ensureBucket(): Promise<void> {
  if (globalThis._s3BucketEnsured) return;

  const client = getS3Client();
  const { bucket } = getS3Config();

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch (err) {
    if (!isBucketMissingError(err)) {
      throw err;
    }
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
  globalThis._s3BucketEnsured = true;
}

export async function uploadObject(input: {
  key: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  await ensureBucket();
  const client = getS3Client();
  const { bucket } = getS3Config();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.buffer,
      ContentType: input.contentType,
    })
  );
  return input.key;
}

export async function deleteObject(key: string): Promise<void> {
  const client = getS3Client();
  const { bucket } = getS3Config();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

export async function downloadObject(key: string): Promise<Buffer> {
  const client = getS3Client();
  const { bucket } = getS3Config();

  const response = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key })
  );

  const chunks: Uint8Array[] = [];
  const body = response.Body;
  if (!body || typeof body === "string") {
    throw new Error("Resposta S3 inválida ao baixar objeto");
  }

  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function getPresignedDownloadUrl(
  key: string,
  expiresIn = 3600
): Promise<string> {
  const client = getS3Client();
  const { bucket } = getS3Config();

  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn }
  );
}

/** Apenas para testes — reseta singleton. */
export function resetS3ClientForTests(): void {
  globalThis._s3Client = undefined;
  globalThis._s3BucketEnsured = undefined;
}
