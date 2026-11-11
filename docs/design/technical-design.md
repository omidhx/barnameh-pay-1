# طراحی فنی نهایی — فاز ۱

> **منبع:** چهار فایل اجرایی + فصل‌های ۹، ۱۶.۲ و ۱۶.۹ سند مادر. خروجی فاز ۱ از [TODO](../../TODO.md).
> این سند چیزی جدید «تصمیم» نمی‌گیرد؛ جمع‌بندی پیاده‌سازی‌محورِ ورودی‌های اجرایی است + چند ناهماهنگی جزئی شناسایی‌شده برای تصمیم صاحب کسب‌وکار.

## ۱. نتیجهٔ سازگاری‌سنجی چهار فایل اجرایی

هر چهار فایل با هم سازگارند؛ هیچ تعارض مسدودکننده‌ای یافت نشد. چهار مورد ناهماهنگی جزئی (نگاشت یک‌به‌یک، نه تعارض):

| # | موضوع | فایل اجرایی | کاتالوگ ۱۶.۹ | پیشنهاد |
|---|---|---|---|---|
| N1 | PDF دوم به بارنامه | `ALREADY_ATTACHED` (business-rules §۶) | `PDF_ALREADY_ATTACHED` | نام کاتالوگ (`PDF_ALREADY_ATTACHED`) — business-rules در همان PR اصلاح شود |
| N2 | تکرار شمارهٔ بارنامه | `DUPLICATE` (data-model I-11) | ندارد (وضعیت import_row است) | `DUPLICATE` به‌عنوان وضعیت ردیف باقی بماند؛ کد خطای کاربر = `WAYBILL_DUPLICATE` به کاتالوگ اضافه شود |
| N3 | وضعیت ردیف نامعتبر | `INVALID` (business-rules §۵) | ندارد | `INVALID` وضعیت ردیف است؛ در کاتالوگ خطای ردیف‌محور با کد علت (مثل `INVALID_DATE_FORMAT`) نمایش داده شود |
| N4 | شمارش جداول | عنوان data-model §۲: «۲۶ جدول» | فهرست §۲: ۲۹ موجودیت (۲۶ پایه + ۳ جدول ۲.۵) | اصلاح عنوان به «۲۹ جدول (۲۶ پایه + ۳ افزودهٔ ۲.۵)» در همان PR |

> طبق قاعدهٔ تقدم، چهار فایل مقدم‌اند — هر سه مورد فوق در قالب issue + اصلاح هم‌زمان سند مادر و فایل اجرایی بسته می‌شوند، نه بداهه در کد.

## ۲. مدل داده نهایی — نگاشت ۲۹ جدول به ماژول‌ها

فهرست کامل از [data-model §۲](../architecture/data-model.md)؛ نگاشت مالکیت برای مرزهای `src/modules/`:

| ماژول | جداول |
|---|---|
| auth | users · user_permissions · driver_access_links · driver_sessions · otp_challenges · tech_admin_access_requests |
| organizations* | organizations · organization_settings · excel_column_mappings |
| imports | import_batches · import_rows |
| waybills | waybills · drivers · waybill_amounts |
| documents | documents · document_access_events |
| payments | payments · payment_reviews · payment_refunds · payment_gateways · gateway_transactions · bank_cards |
| commitments | commitment_versions · commitment_acceptances |
| delivery | release_authorizations |
| notifications | notification_jobs · notifications |
| audit | audit_logs · idempotency_records |

\* «organizations» ماژول پایهٔ تنظیمات است (در ساختار ۱۰ ماژولی، زیرمجموعهٔ settings در نظر گرفته شود یا ماژول `org-settings`; تصمیم نام‌گذاری در فاز ۲).

جمع: ۲۹ جدول (فهرست اجرایی) — تعامل با `idempotency_records` از لایهٔ مشترک `lib/` (middleware-like) انجام می‌شود تا در همهٔ Route Handlerها بدون وابستگی متقابل قابل استفاده باشد.

**قیدهای فیزیکی که باید در اولین migration بیایند** (مرجع کامل: data-model §۴): ۱۰ ایندکس یکتای جزئی · ۶ گروه CHECK · ۳ تریگر (`check_refund_ceiling` با advisory lock، `waybill_identity_immutable`، `commitment_version_immutable`) · ستون تولیدشدهٔ `waybill_year_key` · FKهای مرکب `(organization_id, waybill_id)`.

## ۳. ماشین وضعیت — الگوی پیاده‌سازی

- یک سرویس مرکزی به‌ازای دامنه (`src/modules/<domain>/state-machine.ts`)؛ هیچ Route Handler/کوئری دیگری ستون وضعیت را آپدیت نمی‌کند.
- هر گذار = **یک تراکنش** شامل: `UPDATE ... WHERE id=:id AND status IN (:from_states) AND version=:expected` → صفر ردیفِ همان‌نتیجه = idempotent موفق؛ ناسازگار = `409 PAYMENT_STATE_CONFLICT` → درج `audit_logs` (before/after + correlation_id) → jobهای اطلاع‌رسانی در همان تراکنش.
- خطاهای 40P01/40001 → retry حداکثر ۳ بار با backoff ۲۰۰/۴۰۰/۸۰۰ms.
- **فاز مشتق:** تابع خالص واحد `lib/waybills/phase.ts` با جدول گذار فصل ۵.۳ (default صریح `NEEDS_ATTENTION`) — داشبورد، فهرست، پورتال راننده همگی از همین تابع.
- **canRelease:** تابع خالص + خروجی `{ allowed, unmetCodes[] }`؛ گرنت اتمیک دانلود = ارزیابی + `FOR UPDATE` + درج `document_access_events` + استریم در یک تراکنش.

## ۴. کاتالوگ خطاها — نسخهٔ اولیهٔ `src/lib/errors/catalog.ts`

۳۸ کد از فصل ۱۶.۹ + N2؛ ساختار هر ردیف: `code · humanMessage فارسی · actionHint · retryable · domain`. منبع واحد برای API، لاگ و پنل؛ هیچ پیام فارسی پراکنده در کد نوشته نمی‌شود.

دامنه‌ها: import (۶) · pdf (۴) · payment (۹) · gateway (۸) · commitment (۲) · otp/sms (۴) · waybill (۳) · refund (۲) · bank-card (۱) · generic (۲: `IDEMPOTENCY_KEY_REUSED`, `INTERNAL_ERROR`).

## ۵. الزامات فنی گام بعد (فاز ۲ — پایه پروژه)

1. **مقداردهی:** git init (ریپوی خصوصی) · Next.js 15 App Router + TS strict (`any` ممنوع) · ESLint + Prettier · Vitest + Playwright نصب اما خالی · dependency-cruiser برای مرز ماژول‌ها.
2. **پرisma:** `schema.prisma` اولیه + migration اول با تمام قیدهای فیزیکی SQL خام؛ drift-check (`prisma migrate diff`) در CI از روز اول.
3. **Docker Compose:** سرویس `db` (PG16) + `minio` برای توسعهٔ محلی؛ `docker-compose.prod.yml` (web + worker از یک ایمیج + nginx) طبق ران‌بوک.
4. **احراز هویت پنل:** session کوکی DB-backed · Argon2id · نقش‌ها + مجوزهای مستقل · نشست ۳۰ دقیقه بی‌فعالیتی/۱۲ ساعت مطلق.
5. **CI (GitHub Actions):** lint · typecheck · unit · integration روی PG واقعی (سرویس) · drift · ماتریس دسترسی endpoint×نقش (تولیدشده از کاتالوگ endpoint).
6. **staging + اولین بکاپ/آزمون restore** (شرط عبور فاز ۲ — نه فاز ۷).

ترتیب پیاده‌سازی منطقی فازهای ۳+ (طبق TODO و سند ۱۴.۵): مدل داده → Import → ماشین وضعیت → … (احراز هویت راننده/پورتال در فاز ۴).

## ۶. ریسک‌ها و موارد باز برای مرور صاحب کسب‌وکار

| # | مورد | اثر | وضعیت |
|---|---|---|---|
| R1 | متن رسمی تعهدنامه (حقوقی) | ENFORCED تا تأمین فعال نمی‌شود؛ SHADOW قابل استفاده | artifact فاز ۰ — باز |
| R2 | اکسل نمونهٔ شرکت اول | تنظیم `excel_column_mappings` + تست import واقعی | artifact فاز ۰ — باز |
| R3 | تأیید قالب پیامک روی خط واقعی + قرارداد درگاه | پورتال راننده/درگاه تا آن زمان فقط staging | artifact فاز ۰ — باز |
| R4 | N1–N3 نام‌گذاری خطاها | بدون اصلاح، کاتالوگ با فایل اجرایی ناهم‌زمان می‌شود | نیاز به تأیید پیشنهاد §۱ |
| R5 | سقف حجم/تعداد PDF و رسید | پیش‌فرض ۱۰MB/۵MB قابل تنظیم | تصمیم تنظیمات هنگام onboard |

---

## مستندات مرتبط

- چهار فایل اجرایی: [business-rules](../product/business-rules.md) · [data-model](../architecture/data-model.md) · [state-transitions](../architecture/state-transitions.md) · [invariants](../architecture/invariants.md)
- [وایرفریم پورتال راننده](wireframes-driver-portal.md) · [وایرفریم پنل](wireframes-panel.md)
- [معماری کلی](../architecture/overview.md) · [مدل تهدید](../security/threat-model.md) · [سند مادر v2.5](../master-spec/barnameh-pay-master-doc-2.5.md) فصل ۱۶
