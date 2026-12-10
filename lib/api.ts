/**
 * Error type + Lao messages shared by the whole app.
 * Supabase errors (database / auth / storage) are converted into ApiError codes by `toApiError`,
 * so pages and forms keep the same error handling as the API version.
 */

export class ApiError extends Error {
  constructor(public status: number, public code: string, public fields?: Record<string, string[]>) {
    super(code);
  }
}

export const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
  NOT_SHOP_OWNER: "ບັນຊີນີ້ບໍ່ມີສິດຈັດການຮ້ານ",
  RATE_LIMITED: "ລອງຫຼາຍເທື່ອເກີນໄປ ກະລຸນາລໍຖ້າບຶດໜຶ່ງແລ້ວລອງໃໝ່",
  UNAUTHENTICATED: "ໝົດເວລາເຂົ້າສູ່ລະບົບ ກະລຸນາເຂົ້າສູ່ລະບົບໃໝ່",
  ALREADY_EXISTS: "ມີໝວດໝູ່ຊື່ນີ້ແລ້ວ",
  CATEGORY_IN_USE: "ລຶບບໍ່ໄດ້: ຍັງມີສິນຄ້າໃນໝວດນີ້ ຍ້າຍ ຫຼື ລຶບສິນຄ້າກ່ອນ",
  INVALID_IMAGE: "ຮອງຮັບສະເພາະຮູບ JPG, PNG ຫຼື WEBP",
  NO_IMAGES: "ຮອງຮັບສະເພາະຮູບ JPG, PNG ຫຼື WEBP",
  LIMIT_FILE_SIZE: "ໄຟລ໌ໃຫຍ່ເກີນກຳນົດ (ຮູບ 10MB, ເພງ 15MB)",
  NOT_FOUND: "ບໍ່ພົບຂໍ້ມູນນີ້",
  INVALID_AUDIO: "ຮອງຮັບສະເພາະໄຟລ໌ເພງ mp3 ຫຼື m4a",
  VALIDATION: "ກະລຸນາກວດສອບຂໍ້ມູນທີ່ໃສ່",
  EMAIL_NOT_VERIFIED: "ອີເມວຍັງບໍ່ໄດ້ຢືນຢັນ ກະລຸນາກວດເບິ່ງອີເມວ (ລວມທັງ Spam)",
  INVALID_TOKEN: "ລິ້ງນີ້ໝົດອາຍຸ ຫຼື ຖືກໃຊ້ໄປແລ້ວ ກະລຸນາຂໍລິ້ງໃໝ່",
};

/** Per-field codes put in `fields`. Unknown codes fall back to a generic message. */
export const FIELD_MESSAGES: Record<string, string> = {
  NOT_FOUND: "ບໍ່ພົບຂໍ້ມູນທີ່ເລືອກ",
  END_BEFORE_START: "ເວລາຈົບຕ້ອງຢູ່ຫຼັງເວລາເລີ່ມ",
  INVALID_TIKTOK: "ຊື່ TikTok ບໍ່ຖືກຕ້ອງ",
  INVALID_PHONE: "ເບີໂທບໍ່ຖືກຕ້ອງ",
  INVALID_MAP_URL: "ຕ້ອງເປັນລິ້ງ Google Maps ເຊັ່ນ https://maps.app.goo.gl/...",
  INVALID_EMAIL: "ອີເມວບໍ່ຖືກຕ້ອງ",
  PASSWORD_TOO_SHORT: "ລະຫັດຜ່ານຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ",
  PASSWORD_TOO_LONG: "ລະຫັດຜ່ານຍາວເກີນໄປ",
  WRONG_PASSWORD: "ລະຫັດຜ່ານປັດຈຸບັນບໍ່ຖືກຕ້ອງ",
  SAME_PASSWORD: "ລະຫັດຜ່ານໃໝ່ຕ້ອງບໍ່ຊ້ຳກັບອັນເກົ່າ",
};

/** Translate an error code into a Lao message for the UI. */
export const errorMessage = (e: unknown) =>
  (e instanceof ApiError && MESSAGES[e.code]) || "ບັນທຶກບໍ່ສຳເລັດ ກະລຸນາລອງໃໝ່ອີກຄັ້ງ";

type SupabaseLikeError = { code?: string; status?: number; statusCode?: string | number };

/**
 * Supabase error → ApiError. Postgres codes: 23505 unique, 23503 foreign key, 23514 check,
 * 42501 RLS/permission. PostgREST: PGRST116 no row, PGRST301/303 expired JWT. Auth: `code` strings.
 * Raw messages are never shown (no internal details in the UI).
 */
export function toApiError(e: unknown, httpStatus?: number): ApiError {
  if (e instanceof ApiError) return e;
  const err = (e ?? {}) as SupabaseLikeError;
  const code = err.code ?? "";
  const status = Number(err.status ?? err.statusCode ?? httpStatus ?? 0);
  switch (code) {
    case "23505": return new ApiError(409, "ALREADY_EXISTS");
    case "23503": return new ApiError(409, "CATEGORY_IN_USE");
    case "23514": case "23502": case "22001": case "22P02": case "22023": return new ApiError(400, "VALIDATION");
    case "42501": return new ApiError(403, "NOT_SHOP_OWNER");
    case "PGRST116": return new ApiError(404, "NOT_FOUND");
    case "PGRST301": case "PGRST303": return new ApiError(401, "UNAUTHENTICATED");
    // Supabase Auth
    case "invalid_credentials": return new ApiError(400, "INVALID_CREDENTIALS");
    case "email_not_confirmed": return new ApiError(403, "EMAIL_NOT_VERIFIED");
    case "over_request_rate_limit": case "over_email_send_rate_limit": return new ApiError(429, "RATE_LIMITED");
    case "weak_password": return new ApiError(400, "VALIDATION", { password: ["PASSWORD_TOO_SHORT"] });
    case "same_password": return new ApiError(400, "VALIDATION", { password: ["SAME_PASSWORD"] });
    case "session_not_found": case "refresh_token_not_found": case "bad_jwt": return new ApiError(401, "UNAUTHENTICATED");
  }
  if (status === 429) return new ApiError(429, "RATE_LIMITED");
  if (status === 401) return new ApiError(401, "UNAUTHENTICATED");
  if (status === 403) return new ApiError(403, "NOT_SHOP_OWNER");
  if (status === 413) return new ApiError(413, "LIMIT_FILE_SIZE");
  // Network failures (status 0) and 5xx are retryable.
  return new ApiError(status >= 500 ? status : 503, "INTERNAL");
}

/** `{ data, error }` from supabase-js → data, or throw an ApiError. */
export function unwrap<T>(res: { data: T; error: unknown; status?: number }): NonNullable<T> {
  if (res.error) throw toApiError(res.error, res.status);
  return res.data as NonNullable<T>;
}
