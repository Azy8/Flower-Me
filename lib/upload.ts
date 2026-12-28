import { ApiError, toApiError } from "./api";
import { BUCKET, db, fileUrl, RECEIPTS } from "./supabase";

/**
 * Uploads to the public Supabase Storage bucket. File names are always random (<uuid>.<ext>),
 * never taken from the user. Storage policies (supabase/schema.sql) allow uploads by the owner only.
 *
 * WARNING (no server in this version): these checks run in the browser, so they protect the
 * normal flow, not a determined attacker. That is acceptable because only the signed-in owner can
 * upload (RLS), and the bucket limits size (15 MB) and MIME types.
 */

const IMAGE_MAX = 10 * 1024 * 1024;
const AUDIO_MAX = 15 * 1024 * 1024;
// Photos are shown at most ~600 px wide (×2 on sharp phone screens): 1280 px is plenty, and much smaller.
const MAX_SIDE = 1280;
const QUALITY = 0.75;

async function put(name: string, body: Blob, contentType: string, bucket = BUCKET) {
  const { error } = await db().storage.from(bucket).upload(name, body, { contentType, cacheControl: "31536000", upsert: false });
  if (error) throw toApiError(error);
  return name;
}

/** Best-effort delete (orphans are harmless, just wasted space). */
export async function removeFiles(names: string[], bucket = BUCKET) {
  if (names.length) await db().storage.from(bucket).remove(names).catch(() => {});
}

/**
 * Re-encode an image in the browser: decode → resize (max 1280px) → WebP (JPEG where the browser
 * can't encode WebP, e.g. older Safari). Decoding rejects non-images, and re-encoding drops EXIF/GPS metadata.
 */
async function reencode(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new ApiError(400, "INVALID_IMAGE");
  if (file.size > IMAGE_MAX) throw new ApiError(413, "LIMIT_FILE_SIZE");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new ApiError(400, "INVALID_IMAGE");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ApiError(400, "INVALID_IMAGE");
  ctx.fillStyle = "#fff"; // transparent PNG → white background if it ends up as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, QUALITY));
  const webp = await toBlob("image/webp");
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await toBlob("image/jpeg");
  if (!jpg) throw new ApiError(400, "INVALID_IMAGE");
  return { blob: jpg, ext: "jpg" };
}

/** Upload images; returns their public URLs (in the same order). */
export async function uploadImages(files: File[]) {
  if (!files.length) throw new ApiError(400, "NO_IMAGES");
  const names = await Promise.all(
    files.map(async (f) => {
      const { blob, ext } = await reencode(f);
      return put(`${crypto.randomUUID()}.${ext}`, blob, ext === "webp" ? "image/webp" : "image/jpeg");
    }),
  );
  return names.map(fileUrl);
}

/**
 * Purchase photos → the PRIVATE receipts bucket (same re-encoding: resized, EXIF/GPS removed).
 * Returns the stored file names; show them with signedUrls().
 */
export async function uploadReceipts(files: File[]) {
  if (!files.length) throw new ApiError(400, "NO_IMAGES");
  return Promise.all(
    files.map(async (f) => {
      const { blob, ext } = await reencode(f);
      return put(`${crypto.randomUUID()}.${ext}`, blob, ext === "webp" ? "image/webp" : "image/jpeg", RECEIPTS);
    }),
  );
}

/** Short-lived (1 h) links to private receipt photos: name → URL. Missing files are left out. */
export async function signedUrls(names: string[]): Promise<Record<string, string>> {
  if (!names.length) return {};
  const { data, error } = await db().storage.from(RECEIPTS).createSignedUrls(names, 3600);
  if (error) throw toApiError(error);
  return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

/**
 * Upload a generated bouquet sprite sheet (made in the browser by lib/bouquet.ts, never a user file).
 * Returns its public URL. WebP (with transparency) or JPEG (transparency stored inside, see sheetBlob).
 */
export async function uploadBouquet(blob: Blob, ext: "webp" | "jpg") {
  const type = ext === "webp" ? "image/webp" : "image/jpeg";
  if (blob.type !== type) throw new ApiError(400, "INVALID_IMAGE");
  if (blob.size > AUDIO_MAX) throw new ApiError(413, "LIMIT_FILE_SIZE"); // bucket limit (15 MB)
  return fileUrl(await put(`${crypto.randomUUID()}.${ext}`, blob, type));
}

/** Real audio format from the file's first bytes (the extension / MIME type are not trusted). */
async function audioExt(file: File): Promise<"mp3" | "m4a" | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 3) === "ID3") return "mp3";
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "mp3"; // MPEG frame sync
  if (ascii(4, 8) === "ftyp") return "m4a";
  return null;
}

/** Upload a song; returns its stored file name. */
export async function uploadAudio(file: File) {
  if (file.size > AUDIO_MAX) throw new ApiError(413, "LIMIT_FILE_SIZE");
  const ext = await audioExt(file);
  if (!ext) throw new ApiError(400, "INVALID_AUDIO");
  return put(`${crypto.randomUUID()}.${ext}`, file, ext === "mp3" ? "audio/mpeg" : "audio/mp4");
}
