/** Checks on anything a student posts where others can read it. Students may be under 18, so no contact details. */
export const REPORTS_TO_HIDE = 3;
export const MAX_GROUPS = 10;
export const MAX_MEMBERS = 60;
export const RULES = [
  "Be kind. Explain, do not insult.",
  "Never share phone numbers, emails, addresses or social media names.",
  "Do not post questions from a test that is still open.",
  "Write in your own words. Do not copy pages from books or coaching material.",
];

const RUDE = /\b(fuck\w*|shit\w*|bitch\w*|bastard\w*|asshole\w*|cunt\w*|chutiya\w*|madarchod\w*|bhenchod\w*|behenchod\w*|bhosdi\w*|randi)\b/i;

/** Why this text cannot be posted, or null when it is fine. */
export function postProblem(text: string): string | null {
  const plain = text.replace(/\$[^$]*\$/g, " "); // long numbers inside equations are not phone numbers
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(plain)) return "Please leave out email addresses. Keep the conversation here.";
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|org|net|io|me|gg|xyz|co|link|app)\b)/i.test(plain)) return "Links are not allowed in posts. Explain it in your own words.";
  if (/(?<![\d.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/.test(plain)) return "Please leave out phone numbers. Keep the conversation here.";
  if (/\b(whats\s?app|telegram|instagram|insta\s?id|snapchat|discord)\b/i.test(plain)) return "Please keep the conversation here, not on other apps.";
  if (RUDE.test(plain)) return "Please take out the rude words.";
  return null;
}

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const newCode = (bytes: Uint8Array) => Array.from(bytes, (b) => LETTERS[b % LETTERS.length]).join("");
