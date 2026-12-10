// The contract's own refusals, checked in the browser first. Each mirrors contracts/streak.py; the contract
// stays the judge. Pure: node runs it in tests/unit.

export const GOAL_MIN = 10, GOAL_MAX = 200;
export const REASON_MIN = 10, REASON_MAX = 300;
export const PREFIX_MAX = 120, URL_MAX = 200;

const REFUSED = (cp: number) => cp < 32 || (cp >= 127 && cp < 160) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069) || cp === 0xfeff;
const PLAIN = /^[A-Za-z0-9\-._~/]+$/;

export function textProblem(raw: string, low: number, high: number, what: string): string {
  const text = String(raw ?? "").trim();
  if (text.length < low || String(raw ?? "").length > high) return `${what} is ${low} to ${high} characters; this one is ${text.length}`;
  for (const ch of text) if (REFUSED(ch.codePointAt(0) ?? 0)) return `${what} is one line, with no control or direction characters`;
  return "";
}

export function prefixProblem(prefix: string): string {
  if (prefix.length > PREFIX_MAX) return `The posts prefix is at most ${PREFIX_MAX} characters`;
  if (!prefix.startsWith("https://")) return "The posts prefix starts with https://";
  const rest = prefix.slice(8);
  if (!PLAIN.test(rest)) return "The posts prefix uses only letters, digits and - . _ ~ / after https://";
  const host = rest.split("/")[0];
  if (!rest.includes("/") || !host.includes(".") || host !== host.toLowerCase() || host.startsWith(".") || host.endsWith(".")) return "The posts prefix names a lowercase host, such as myblog.example/";
  if (!prefix.endsWith("/")) return "The posts prefix ends with /";
  if (rest.includes("//") || ("/" + rest).includes("/./") || ("/" + rest).includes("/../")) return 'The posts prefix has no empty, "." or ".." segment';
  return "";
}

export function urlProblem(url: string, prefix: string): string {
  const u = url.trim();
  if (u.length > URL_MAX) return `The page address is at most ${URL_MAX} characters`;
  if (!u.startsWith("https://")) return "The page address starts with https://";
  const rest = u.slice(8);
  if (!PLAIN.test(rest)) return "The page address uses only letters, digits and - . _ ~ / after https://";
  const [host, ...path] = rest.split("/");
  if (!path.join("/") || !host.includes(".") || host !== host.toLowerCase()) return "The page address names a lowercase host, then a path";
  if (rest.includes("//")) return "The page address has no empty segment";
  if (!(u.startsWith(prefix) && u.length > prefix.length)) return `This streak's posts are pages under ${prefix}`;
  return "";
}

export const checkReason = (reason: string) => (reason.trim() ? textProblem(reason, REASON_MIN, REASON_MAX, "The reason") : "Write the reason first");
