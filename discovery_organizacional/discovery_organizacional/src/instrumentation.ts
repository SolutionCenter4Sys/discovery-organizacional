/** Boot: valida S3 se backend=s3. Filesystem cria pasta no primeiro upload (lazy). */
export async function register(): Promise<void> {
  if (process.env.S3_SKIP_VALIDATION === "1") {
    return;
  }

  const backend =
    process.env.STORAGE_BACKEND?.trim().toLowerCase() || "filesystem";

  if (backend === "s3") {
    const { validateS3Env } = await import("@/lib/storage/s3-env");
    validateS3Env();
  }
}
