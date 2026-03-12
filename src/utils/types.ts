// Decoder types
export type DecoderType = 'jwt' | 'timestamp' | 'base64' | 'hex' | 'url' | 'unicode' | 'html';

export interface DecodeResult {
  type: DecoderType;
  decoded: string;
  full?: Record<string, unknown>;
}

export interface Settings {
  triggerMode: 'auto' | 'icon' | 'contextMenu';
  displayStyle: 'inline' | 'replace' | 'tooltip';
  enabledFormats: DecoderType[];
}

export const DEFAULT_SETTINGS: Settings = {
  triggerMode: 'auto',
  displayStyle: 'inline',
  enabledFormats: ['jwt', 'timestamp', 'base64', 'hex', 'url', 'unicode', 'html'],
};

export const FORMAT_LABELS: Record<DecoderType, string> = {
  jwt: 'JWT',
  timestamp: 'Time',
  url: 'URL',
  unicode: 'Unicode',
  html: 'HTML',
  base64: 'Base64',
  hex: 'Hex',
};

export const FORMAT_COLORS: Record<DecoderType, string> = {
  jwt: '#ec4899',
  timestamp: '#8b5cf6',
  url: '#f59e0b',
  unicode: '#06b6d4',
  html: '#ef4444',
  base64: '#3b82f6',
  hex: '#10b981',
};
