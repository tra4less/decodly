import { DecodeResult, DecoderType } from './types';

/**
 * Check if character is readable (printable ASCII or common Unicode)
 */
function isReadableChar(code: number): boolean {
  if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) return true;
  if (code >= 0x4e00 && code <= 0x9fff) return true; // CJK
  if (code >= 0x3040 && code <= 0x30ff) return true; // Japanese
  if (code >= 0xac00 && code <= 0xd7af) return true; // Korean
  if (code >= 0x0400 && code <= 0x04ff) return true; // Cyrillic
  if (code >= 0x0600 && code <= 0x06ff) return true; // Arabic
  if (code >= 0x0e00 && code <= 0x0e7f) return true; // Thai
  if (code >= 0x00c0 && code <= 0x00ff) return true; // Latin Extended
  if (code >= 0x0100 && code <= 0x017f) return true; // Latin Extended-A
  if (code >= 0x0370 && code <= 0x03ff) return true; // Greek
  if (code >= 0x0590 && code <= 0x05ff) return true; // Hebrew
  return false;
}

/**
 * Check if string is mostly readable
 */
function isReadable(str: string, threshold = 0.8): boolean {
  const readableCount = [...str].filter((char) => isReadableChar(char.charCodeAt(0))).length;
  return readableCount / str.length >= threshold;
}

/**
 * Decode Base64URL (URL-safe Base64, used in JWT)
 */
function decodeBase64Url(str: string): string | null {
  if (!str) return null;
  try {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const padding = base64.length % 4;
    if (padding) base64 += '='.repeat(4 - padding);
    return atob(base64);
  } catch {
    return null;
  }
}

/**
 * Format date for display
 */
function formatDate(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const absDiff = Math.abs(diff);
  const iso = date.toISOString().replace('T', ' ').substring(0, 19);

  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  let relative = '';
  if (days > 365) relative = `${Math.floor(days / 365)}y`;
  else if (days > 30) relative = `${Math.floor(days / 30)}mo`;
  else if (days > 0) relative = `${days}d`;
  else if (hours > 0) relative = `${hours}h`;
  else if (minutes > 0) relative = `${minutes}m`;
  else relative = `${seconds}s`;

  const direction = diff > 0 ? 'ago' : 'from now';
  return `${iso} (${relative} ${direction})`;
}

/**
 * Decode JWT token
 */
export function decodeJwt(str: string): DecodeResult | null {
  if (!str || str.length < 20) return null;

  const jwtRegex = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
  if (!jwtRegex.test(str)) return null;

  const parts = str.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]) || '{}');
    const payload = JSON.parse(decodeBase64Url(parts[1]) || '{}');

    if (!header.alg && !header.typ) return null;

    const info: string[] = [];
    if (header.alg) info.push(`alg: ${header.alg}`);
    if (payload.sub) info.push(`sub: ${payload.sub}`);
    if (payload.iss) info.push(`iss: ${payload.iss}`);
    if (payload.exp) {
      const expDate = new Date(payload.exp * 1000);
      const isExpired = expDate < new Date();
      info.push(`exp: ${formatDate(expDate)}${isExpired ? ' (EXPIRED)' : ''}`);
    }

    return {
      type: 'jwt',
      decoded: info.join(' | '),
      full: { header, payload },
    };
  } catch {
    return null;
  }
}

/**
 * Decode Unix timestamp
 */
export function decodeTimestamp(str: string): DecodeResult | null {
  if (!str || !/^\d{10,13}$/.test(str)) return null;

  const num = parseInt(str, 10);
  const date = str.length === 10 ? new Date(num * 1000) : new Date(num);
  const year = date.getFullYear();

  if (year < 1970 || year > 2100) return null;

  const now = new Date();
  if (Math.abs(date.getFullYear() - now.getFullYear()) > 50) return null;

  return {
    type: 'timestamp',
    decoded: formatDate(date),
    full: { date: date.toISOString(), format: str.length === 10 ? 'seconds' : 'milliseconds' },
  };
}

/**
 * Decode Base64 string
 */
export function decodeBase64(str: string): DecodeResult | null {
  if (!str || str.length < 16 || str.includes('.')) return null;

  // Must match strict Base64 pattern
  const base64Regex = /^[A-Za-z0-9+/]+=*$/;
  if (!base64Regex.test(str)) return null;

  // Must have valid padding (length % 4 should be 0 after removing padding)
  const withoutPadding = str.replace(/=+$/, '');
  const paddingNeeded = (4 - (withoutPadding.length % 4)) % 4;
  if (str.endsWith('=') && str.length - withoutPadding.length !== paddingNeeded) return null;

  // Skip if looks like a common word/identifier (all lowercase, all uppercase, or camelCase)
  if (/^[a-z]+$/.test(str) || /^[A-Z]+$/.test(str)) return null;
  if (/^[a-z]+[A-Z][a-zA-Z]*$/.test(str)) return null; // camelCase
  if (/^[A-Z][a-z]+(?:[A-Z][a-z]+)*$/.test(str)) return null; // PascalCase

  // Should contain a mix of character types for real Base64
  const hasUpper = /[A-Z]/.test(str);
  const hasLower = /[a-z]/.test(str);
  const hasDigit = /[0-9]/.test(str);
  const hasSpecial = /[+/]/.test(str);
  const hasPadding = /=/.test(str);

  // Real Base64 usually has mixed case + digits, or has +/= characters
  if (!hasSpecial && !hasPadding && !(hasUpper && hasLower && hasDigit)) return null;

  try {
    const binaryStr = atob(str);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    let decoded: string;
    try {
      decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      decoded = binaryStr;
    }

    // Stricter readability check - 90% must be readable
    if (!isReadable(decoded, 0.9) || decoded === str) return null;

    // Decoded should look like actual text, not gibberish
    // Skip if too many special characters or control chars
    const alphaNumCount = (decoded.match(/[a-zA-Z0-9\u4e00-\u9fff\s]/g) || []).length;
    if (alphaNumCount / decoded.length < 0.7) return null;

    return { type: 'base64', decoded };
  } catch {
    return null;
  }
}

/**
 * Decode Hex string
 */
export function decodeHex(str: string): DecodeResult | null {
  if (!str || str.length < 4 || str.length % 2 !== 0) return null;
  if (!/^[0-9a-fA-F]+$/.test(str)) return null;
  if (/^\d{10,13}$/.test(str)) return null; // Skip timestamps

  try {
    const bytes = new Uint8Array(str.length / 2);
    for (let i = 0; i < str.length; i += 2) {
      bytes[i / 2] = parseInt(str.substring(i, i + 2), 16);
    }

    let decoded: string;
    try {
      decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      decoded = [...bytes].map((b) => String.fromCharCode(b)).join('');
    }

    if (!isReadable(decoded)) return null;
    return { type: 'hex', decoded };
  } catch {
    return null;
  }
}

/**
 * Decode URL encoded string (supports full URLs)
 */
export function decodeUrl(str: string): DecodeResult | null {
  if (!str || !str.includes('%') || !/%[0-9A-Fa-f]{2}/.test(str)) return null;

  try {
    // Try to decode the entire string
    const decoded = decodeURIComponent(str);
    if (decoded === str) return null;

    // Just show the full decoded string
    return { type: 'url', decoded };
  } catch {
    // If full decode fails, try partial decode
    try {
      const decoded = str.replace(/%[0-9A-Fa-f]{2}/g, (match) => {
        try {
          return decodeURIComponent(match);
        } catch {
          return match;
        }
      });
      if (decoded === str) return null;
      return { type: 'url', decoded };
    } catch {
      return null;
    }
  }
}

/**
 * Decode Unicode escape sequences
 */
export function decodeUnicode(str: string): DecodeResult | null {
  if (!str || !/\\u[0-9A-Fa-f]{4}/.test(str)) return null;

  try {
    const decoded = str.replace(/\\u([0-9A-Fa-f]{4})/gi, (_, code) =>
      String.fromCharCode(parseInt(code, 16))
    );
    if (decoded === str) return null;
    return { type: 'unicode', decoded };
  } catch {
    return null;
  }
}

/**
 * Decode HTML entities
 */
export function decodeHtmlEntities(str: string): DecodeResult | null {
  if (!str || !str.includes('&') || !str.includes(';')) return null;
  if (!/&(?:#\d+|#x[0-9A-Fa-f]+|[a-zA-Z]+);/.test(str)) return null;

  const entities: Record<string, string> = {
    '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&apos;': "'",
    '&nbsp;': ' ', '&copy;': '\u00A9', '&reg;': '\u00AE', '&trade;': '\u2122',
    '&ldquo;': '\u201C', '&rdquo;': '\u201D', '&lsquo;': '\u2018', '&rsquo;': '\u2019',
    '&ndash;': '\u2013', '&mdash;': '\u2014', '&hellip;': '\u2026', '&bull;': '\u2022',
  };

  try {
    let decoded = str;
    for (const [entity, char] of Object.entries(entities)) {
      decoded = decoded.split(entity).join(char);
    }
    decoded = decoded.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
    decoded = decoded.replace(/&#x([0-9A-Fa-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

    if (decoded === str) return null;
    return { type: 'html', decoded };
  } catch {
    return null;
  }
}

/**
 * Try all decoders and return the first successful result
 */
export function tryDecode(str: string, enabledFormats?: DecoderType[]): DecodeResult | null {
  if (!str || typeof str !== 'string') return null;

  const trimmed = str.trim();
  if (trimmed.length < 4 || trimmed.length > 50000) return null;

  const decoders: Array<{ type: DecoderType; fn: (s: string) => DecodeResult | null }> = [
    { type: 'jwt', fn: decodeJwt },
    { type: 'timestamp', fn: decodeTimestamp },
    { type: 'url', fn: decodeUrl },
    { type: 'unicode', fn: decodeUnicode },
    { type: 'html', fn: decodeHtmlEntities },
    { type: 'base64', fn: decodeBase64 },
    { type: 'hex', fn: decodeHex },
  ];

  for (const { type, fn } of decoders) {
    if (enabledFormats && !enabledFormats.includes(type)) continue;
    const result = fn(trimmed);
    if (result) return result;
  }

  return null;
}

/**
 * Decode with specific format
 */
export function decodeWithFormat(str: string, format: DecoderType | 'auto'): DecodeResult | null {
  if (format === 'auto') return tryDecode(str);

  const decoderMap: Record<DecoderType, (s: string) => DecodeResult | null> = {
    jwt: decodeJwt,
    timestamp: decodeTimestamp,
    base64: decodeBase64,
    hex: decodeHex,
    url: decodeUrl,
    unicode: decodeUnicode,
    html: decodeHtmlEntities,
  };

  return decoderMap[format]?.(str) || null;
}
