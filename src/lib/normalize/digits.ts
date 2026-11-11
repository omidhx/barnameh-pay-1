// Single digit-normalization utility (root AGENTS.md): Persian/Arabic → Latin,
// applied to every numeric input (search, OTP, mobile, manual amounts).

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(input: string): string {
  let out = "";
  for (const ch of input.trim()) {
    const persian = PERSIAN_DIGITS.indexOf(ch);
    if (persian >= 0) {
      out += String(persian);
      continue;
    }
    const arabic = ARABIC_DIGITS.indexOf(ch);
    if (arabic >= 0) {
      out += String(arabic);
      continue;
    }
    out += ch;
  }
  return out;
}
