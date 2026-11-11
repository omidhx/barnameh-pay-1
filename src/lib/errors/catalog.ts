// Single error catalog (root AGENTS.md + master spec 16.9):
// every user-facing error = stable code + Persian humanMessage + Persian action hint.
// No Persian message may ever be hardcoded outside this file.
// Codes come from master spec chapter 16.9 (+ WAYBILL_DUPLICATE — design N2).

export type ErrorDomain =
  | "import"
  | "pdf"
  | "payment"
  | "gateway"
  | "commitment"
  | "otp"
  | "sms"
  | "waybill"
  | "refund"
  | "bank_card"
  | "auth"
  | "generic";

export interface ErrorDefinition {
  /** Stable, unique code — safe to switch on in clients and tests. */
  readonly code: string;
  /** Short Persian message for the user/operator. */
  readonly humanMessage: string;
  /** Persian suggested action. */
  readonly actionHint: string;
  readonly retryable: boolean;
  readonly domain: ErrorDomain;
  readonly httpStatus: number;
}

function def(
  code: string,
  humanMessage: string,
  actionHint: string,
  domain: ErrorDomain,
  httpStatus: number,
  retryable = false,
): ErrorDefinition {
  return { code, humanMessage, actionHint, domain, httpStatus, retryable };
}

const CATALOG = {
  // --- auth (panel; phase 2) ---
  AUTH_INVALID_CREDENTIALS: def(
    "AUTH_INVALID_CREDENTIALS",
    "شماره یا رمز اشتباه است.",
    "اطلاعات ورود را بررسی کنید؛ در صورت فراموشی رمز با مدیر سازمان تماس بگیرید.",
    "auth",
    401,
  ),
  AUTH_SESSION_EXPIRED: def(
    "AUTH_SESSION_EXPIRED",
    "نشست شما پایان یافته است.",
    "دوباره وارد شوید.",
    "auth",
    401,
  ),
  AUTH_FORBIDDEN: def(
    "AUTH_FORBIDDEN",
    "شما به این بخش دسترسی ندارید.",
    "برای دریافت دسترسی با مدیر یا سرپرست سازمان تماس بگیرید.",
    "auth",
    403,
  ),
  AUTH_ACCOUNT_LOCKED: def(
    "AUTH_ACCOUNT_LOCKED",
    "به دلیل تلاش‌های ناموفق، این حساب موقتاً قفل شده است.",
    "چند دقیقه بعد دوباره تلاش کنید یا با مدیر سازمان تماس بگیرید.",
    "auth",
    423,
  ),
  VALIDATION_ERROR: def(
    "VALIDATION_ERROR",
    "اطلاعات ارسالی معتبر نیست.",
    "مقادیر فرم را بررسی کنید.",
    "generic",
    422,
  ),
  INTERNAL_ERROR: def(
    "INTERNAL_ERROR",
    "خطای غیرمنتظره در سامانه رخ داد.",
    "با کد پیگیری با پشتیبانی تماس بگیرید.",
    "generic",
    500,
    true,
  ),

  // --- import ---
  IMPORT_MISSING_COLUMNS: def(
    "IMPORT_MISSING_COLUMNS",
    "فایل اکسل ستون‌های لازم را ندارد.",
    "فهرست ستون‌های غایب نمایش داده می‌شود؛ فایل اصلاح شود.",
    "import",
    422,
  ),
  IMPORT_ROW_PREV_CANCELLED: def(
    "IMPORT_ROW_PREV_CANCELLED",
    "این ردیف بارنامه باطل‌شدهٔ قبلی است.",
    "نیازی به اقدام نیست — خودکار رد شد.",
    "import",
    422,
  ),
  IMPORT_ALREADY_PROCESSED: def(
    "IMPORT_ALREADY_PROCESSED",
    "این فایل قبلاً با موفقیت وارد شده است.",
    "برای ورود مجدد، فایل تغییر یافته بفرستید.",
    "import",
    409,
  ),
  FORMULA_NOT_CACHED: def(
    "FORMULA_NOT_CACHED",
    "مقدار فرمول این سلول اکسل محاسبه نشده است.",
    "فایل را در اکسل باز و ذخیره کنید.",
    "import",
    422,
  ),
  INVALID_DATE_FORMAT: def(
    "INVALID_DATE_FORMAT",
    "تاریخ این ردیف قابل تفسیر نیست.",
    "قالب تاریخ ستون را اصلاح کنید.",
    "import",
    422,
  ),
  WAYBILL_DUPLICATE: def(
    "WAYBILL_DUPLICATE",
    "این شماره بارنامه قبلاً در سامانه ثبت شده است.",
    "شماره بارنامه و سال را بررسی کنید؛ رکورد تکراری ساخته نمی‌شود.",
    "import",
    409,
  ),

  // --- pdf / documents ---
  PDF_MATCH_NOT_FOUND: def(
    "PDF_MATCH_NOT_FOUND",
    "شماره این PDF در بارنامه‌ها پیدا نشد.",
    "اتصال دستی یا بررسی شماره.",
    "pdf",
    422,
  ),
  PDF_ALREADY_ATTACHED: def(
    "PDF_ALREADY_ATTACHED",
    "این بارنامه قبلاً PDF دارد (قاعدهٔ ۱:۱).",
    "در صورت لزوم جایگزینی با مجوز.",
    "pdf",
    409,
  ),
  PDF_EMBEDDED_JS_DISABLED: def(
    "PDF_EMBEDDED_JS_DISABLED",
    "این PDF حاوی JavaScript است و پذیرفته نمی‌شود.",
    "نسخه بدون اسکریپت را بفرستید.",
    "pdf",
    422,
  ),
  WAYBILL_RELEASE_BLOCKED: def(
    "WAYBILL_RELEASE_BLOCKED",
    "آزادسازی سند مجاز نیست.",
    "شرط‌های برقرارنشده فهرست می‌شود.",
    "pdf",
    409,
  ),

  // --- payment ---
  PAYMENT_ALREADY_REVIEWED: def(
    "PAYMENT_ALREADY_REVIEWED",
    "این پرداخت قبلاً بررسی شده است.",
    "نیازی به اقدام نیست (بدون اثر تکراری).",
    "payment",
    409,
  ),
  PAYMENT_STATE_CONFLICT: def(
    "PAYMENT_STATE_CONFLICT",
    "وضعیت این پرداخت همین حالا تغییر کرده است.",
    "صفحه را نوسازی کنید و وضعیت جدید را ببینید.",
    "payment",
    409,
  ),
  PAYMENT_TRACKING_DUPLICATE: def(
    "PAYMENT_TRACKING_DUPLICATE",
    "این شماره پیگیری قبلاً برای پرداخت دیگری ثبت شده است.",
    "شماره پیگیری را بررسی کنید.",
    "payment",
    409,
  ),
  PAYMENT_AUTO_VERIFIED: def(
    "PAYMENT_AUTO_VERIFIED",
    "این پرداخت درگاهی خودکار تأیید شده و نیازمند بررسی نیست.",
    "نیازی به اقدام نیست.",
    "payment",
    409,
  ),
  OVERPAYMENT_REQUIRES_DISCREPANCY: def(
    "OVERPAYMENT_REQUIRES_DISCREPANCY",
    "مبلغ پرداخت بیش از ماندهٔ بدهی است.",
    "از مسیر مغایرت/اضافه‌پرداخت اقدام کنید.",
    "payment",
    422,
  ),
  AMOUNT_CHANGED: def(
    "AMOUNT_CHANGED",
    "مبلغ بارنامه از زمان ثبت این پرداخت تغییر کرده است.",
    "از مسیر اصلاح مبلغ/مغایرت اقدام کنید.",
    "payment",
    409,
  ),
  AMOUNT_CORRECTED_RESIDUAL_SENT: def(
    "AMOUNT_CORRECTED_RESIDUAL_SENT",
    "مبلغ اصلاح شد و لینک مابقی ارسال شد.",
    "پیگیری پرداخت مابقی راننده.",
    "payment",
    200,
  ),
  OVERPAID_NOTIFY_SENT: def(
    "OVERPAID_NOTIFY_SENT",
    "اضافه‌پرداخت به راننده اطلاع داده شد.",
    "هماهنگی بازگشت مبلغ اضافه.",
    "payment",
    200,
  ),

  // --- gateway (v2.5) ---
  GATEWAY_NOT_CONFIGURED: def(
    "GATEWAY_NOT_CONFIGURED",
    "درگاه پرداخت برای سازمان تنظیم نشده است.",
    "مدیر سامانه پیکربندی درگاه را کامل کند.",
    "gateway",
    409,
  ),
  GATEWAY_INIT_FAILED: def(
    "GATEWAY_INIT_FAILED",
    "شروع پرداخت آنلاین الان ممکن نیست.",
    "دوباره تلاش کنید یا کارت‌به‌کارت کنید.",
    "gateway",
    502,
    true,
  ),
  GATEWAY_VERIFY_FAILED: def(
    "GATEWAY_VERIFY_FAILED",
    "تأیید پرداخت آنلاین ناموفق بود.",
    "دوباره تلاش کنید یا کارت‌به‌کارت کنید.",
    "gateway",
    502,
  ),
  GATEWAY_AMOUNT_MISMATCH: def(
    "GATEWAY_AMOUNT_MISMATCH",
    "مبلغ تأییدشدهٔ درگاه با مبلغ بارنامه مطابقت ندارد.",
    "پرداخت تکراری نباید ثبت شود؛ برای بررسی با شرکت تماس بگیرید.",
    "gateway",
    409,
  ),
  GATEWAY_CALLBACK_INVALID: def(
    "GATEWAY_CALLBACK_INVALID",
    "پاسخ بازگشتی درگاه معتبر نیست.",
    "تراکنش مبنای پرداخت نیست؛ نیازی به اقدام نیست.",
    "gateway",
    400,
  ),
  GATEWAY_REFERENCE_DUPLICATE: def(
    "GATEWAY_REFERENCE_DUPLICATE",
    "این مرجع تراکنش قبلاً استفاده شده است.",
    "مرجع را بررسی کنید.",
    "gateway",
    409,
  ),

  // --- commitment ---
  COMMITMENT_NO_ACTIVE_VERSION: def(
    "COMMITMENT_NO_ACTIVE_VERSION",
    "نسخهٔ نهایی تعهدنامه هنوز فعال نشده است.",
    "با مدیر سامانه تماس بگیرید.",
    "commitment",
    409,
  ),
  COMMITMENT_NOT_ACCEPTED: def(
    "COMMITMENT_NOT_ACCEPTED",
    "برای پرداخت، ابتدا باید تعهدنامه را بپذیرید و امضا کنید.",
    "به گام تعهدنامه بازگردید یا با شرکت تماس بگیرید.",
    "commitment",
    403,
  ),
  TEMPLATE_VARIABLE_UNRESOLVED: def(
    "TEMPLATE_VARIABLE_UNRESOLVED",
    "متغیر قالب تعهدنامه مقدار ندارد.",
    "داده بارنامه/راننده را کامل کنید.",
    "commitment",
    422,
  ),

  // --- otp / sms ---
  OTP_CHALLENGE_LOCKED: def(
    "OTP_CHALLENGE_LOCKED",
    "تعداد تلاش‌های کد بیش از حد مجاز بود.",
    "پس از ۱۵ دقیقه دوباره تلاش کنید.",
    "otp",
    429,
  ),
  OTP_MOBILE_SUSPENDED: def(
    "OTP_MOBILE_SUSPENDED",
    "درخواست کد برای این شماره موقتاً متوقف شده است.",
    "با شرکت تماس بگیرید.",
    "otp",
    429,
  ),
  SMS_NOT_DELIVERED_PHONE_OFF: def(
    "SMS_NOT_DELIVERED_PHONE_OFF",
    "پیامک به راننده نرسید؛ تلفن خاموش/غیرفعال بود.",
    "تماس تلفنی با راننده یا ارسال مجدد بعداً.",
    "sms",
    200,
  ),
  SMS_DAILY_CAP_REACHED: def(
    "SMS_DAILY_CAP_REACHED",
    "سقف پیامک روزانهٔ سازمان پر شده است.",
    "سرپرست سقف را بررسی/افزایش دهد؛ پیام‌ها در صف می‌مانند.",
    "sms",
    429,
  ),

  // --- waybill ---
  WAYBILL_NOT_ACTIVE: def(
    "WAYBILL_NOT_ACTIVE",
    "این بارنامه باطل یا بایگانی شده است.",
    "پرونده فعال را بررسی کنید.",
    "waybill",
    409,
  ),
  WAYBILL_IDENTITY_IMMUTABLE: def(
    "WAYBILL_IDENTITY_IMMUTABLE",
    "شماره/سال بارنامه پس از ثبت قابل تغییر نیست.",
    "ابطال و ثبت مجدد انجام شود.",
    "waybill",
    409,
  ),

  // --- refund ---
  REFUND_AWAITING_APPROVAL: def(
    "REFUND_AWAITING_APPROVAL",
    "بازگشت وجه ثبت شد و منتظر تأیید سرپرست است.",
    "تأیید توسط سرپرست عملیات.",
    "refund",
    200,
  ),
  REFUND_EXCEEDS_CEILING: def(
    "REFUND_EXCEEDS_CEILING",
    "مبلغ بازگشت از پرداخت‌های تأییدشده بیشتر است.",
    "مبلغ را اصلاح کنید.",
    "refund",
    422,
  ),

  // --- bank cards (v2.5) ---
  BANK_CARD_INVALID: def(
    "BANK_CARD_INVALID",
    "شماره کارت/شبای واردشده معتبر نیست.",
    "ارقام را بررسی کنید.",
    "bank_card",
    422,
  ),

  // --- generic ---
  NO_PAYMENT_METHOD_AVAILABLE: def(
    "NO_PAYMENT_METHOD_AVAILABLE",
    "هیچ روش پرداختی برای این پرونده فعال نیست.",
    "مدیر سامانه درگاه/کارت را فعال کند.",
    "generic",
    409,
  ),
  IDEMPOTENCY_KEY_REUSED: def(
    "IDEMPOTENCY_KEY_REUSED",
    "این کلید Idempotency قبلاً با درخواست متفاوتی استفاده شده است.",
    "درخواست را با کلید جدید بفرستید.",
    "generic",
    409,
  ),
} as const satisfies Record<string, ErrorDefinition>;

export type ErrorCode = keyof typeof CATALOG;

export const ERROR_CATALOG: Readonly<Record<ErrorCode, ErrorDefinition>> = CATALOG;

export function getError(code: ErrorCode): ErrorDefinition {
  return ERROR_CATALOG[code];
}
