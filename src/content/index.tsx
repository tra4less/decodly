import { tryDecode, decodeWithFormat } from '../utils/decoder';
import { getSettings } from '../utils/storage';
import { Settings, DEFAULT_SETTINGS, FORMAT_LABELS, DecoderType } from '../utils/types';
import './styles.css';

const CONFIG = {
  PROCESSED_ATTR: 'data-decodly-processed',
  RESULT_CLASS: 'decodly-result',
  MAX_STRING_LENGTH: 50000,
  MIN_STRING_LENGTH: 4,
};

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'TEXTAREA', 'INPUT']);
const processedStrings = new Set<string>();
let currentSettings: Settings = DEFAULT_SETTINGS;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function shouldSkipNode(node: Node): boolean {
  if (!node) return true;
  if ((node.parentElement as HTMLElement)?.hasAttribute(CONFIG.PROCESSED_ATTR)) return true;
  let parent = node.parentElement;
  while (parent) {
    if (SKIP_TAGS.has(parent.tagName) || parent.classList?.contains(CONFIG.RESULT_CLASS)) return true;
    parent = parent.parentElement;
  }
  return false;
}

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function createResultElement(decoded: string, type: DecoderType, style: Settings['displayStyle']): HTMLElement {
  const span = document.createElement('span');
  span.className = CONFIG.RESULT_CLASS;
  span.setAttribute('data-decode-type', type);
  const label = FORMAT_LABELS[type];

  if (style === 'replace') {
    span.classList.add('decodly-replaced');
    span.innerHTML = `<span class="decodly-type">${label}</span> ${escapeHtml(decoded)}`;
  } else {
    span.innerHTML = `↳ <span class="decodly-type">${label}</span> ${escapeHtml(decoded)}`;
  }
  span.title = `Decoded ${label}: ${decoded}`;
  return span;
}

function extractPotentialStrings(text: string): Array<{ string: string; index: number }> {
  const results: Array<{ string: string; index: number }> = [];
  const seen = new Set<string>();

  const patterns = [
    // JWT: header.payload.signature
    /[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g,
    // Full URL with encoded parts (higher priority)
    /https?:\/\/[^\s<>"']*(?:%[0-9A-Fa-f]{2}|\\u[0-9A-Fa-f]{4})[^\s<>"']*/g,
    // Unicode escape - match entire JSON string value or whole segment containing unicode
    /"(?:[^"\\]|\\.)*\\u[0-9A-Fa-f]{4}(?:[^"\\]|\\.)*"/g,
    /[^\s"'<>]*\\u[0-9A-Fa-f]{4}[^\s"'<>]*/g,
    // HTML entities
    /(?:&(?:#\d+|#x[0-9A-Fa-f]+|[a-zA-Z]+);)+/g,
    // Timestamp
    /\b\d{10,13}\b/g,
    // Base64 (16+ chars, must have mixed case or special chars)
    /[A-Za-z0-9+/]{16,}={0,2}/g,
    // Hex (8+ chars)
    /\b[0-9a-fA-F]{8,}\b/g,
  ];

  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      let str = match[0];
      // Remove surrounding quotes from JSON string matches
      if (str.startsWith('"') && str.endsWith('"')) {
        str = str.slice(1, -1);
      }
      if (str.length < CONFIG.MIN_STRING_LENGTH || str.length > CONFIG.MAX_STRING_LENGTH) continue;
      const key = `${match.index}:${str}`;
      if (seen.has(key) || processedStrings.has(str)) continue;
      seen.add(key);
      results.push({ string: str, index: match.index });
    }
  }

  results.sort((a, b) => a.index - b.index);
  const filtered: typeof results = [];
  let lastEnd = 0;
  for (const item of results) {
    if (item.index >= lastEnd) {
      filtered.push(item);
      lastEnd = item.index + item.string.length;
    }
  }
  return filtered;
}

function processTextNode(textNode: Text, settings: Settings = currentSettings): void {
  if (shouldSkipNode(textNode)) return;
  const text = textNode.textContent || '';
  if (text.trim().length < CONFIG.MIN_STRING_LENGTH) return;

  const potentialStrings = extractPotentialStrings(text);
  const decodable = potentialStrings
    .map((item) => {
      const result = tryDecode(item.string, settings.enabledFormats);
      return result ? { ...item, ...result } : null;
    })
    .filter(Boolean) as Array<{ string: string; index: number; type: DecoderType; decoded: string }>;

  if (decodable.length === 0) return;

  textNode.parentElement?.setAttribute(CONFIG.PROCESSED_ATTR, 'true');
  const fragment = document.createDocumentFragment();
  let lastIndex = 0;

  for (const item of decodable) {
    if (item.index > lastIndex) {
      fragment.appendChild(document.createTextNode(text.substring(lastIndex, item.index)));
    }

    if (settings.displayStyle === 'replace') {
      fragment.appendChild(createResultElement(item.decoded, item.type, settings.displayStyle));
    } else {
      const encodedSpan = document.createElement('span');
      encodedSpan.textContent = item.string;
      encodedSpan.className = 'decodly-encoded';
      fragment.appendChild(encodedSpan);
      fragment.appendChild(createResultElement(item.decoded, item.type, settings.displayStyle));
    }

    processedStrings.add(item.string);
    lastIndex = item.index + item.string.length;
  }

  if (lastIndex < text.length) {
    fragment.appendChild(document.createTextNode(text.substring(lastIndex)));
  }
  textNode.parentNode?.replaceChild(fragment, textNode);
}

function scanPage(settings: Settings = currentSettings): void {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (shouldSkipNode(node)) return NodeFilter.FILTER_REJECT;
      if (!node.textContent?.trim() || node.textContent.trim().length < CONFIG.MIN_STRING_LENGTH) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
  textNodes.forEach((node) => {
    try { processTextNode(node, settings); } catch (e) { console.warn('Decodly error:', e); }
  });
}

function debouncedScan(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => scanPage(currentSettings), 300);
}

function showFloatingResult(text: string, type: string): void {
  document.querySelector('.decodly-floating')?.remove();
  const popup = document.createElement('div');
  popup.className = 'decodly-floating';
  popup.setAttribute('data-decode-type', type);
  popup.innerHTML = `
    <div class="decodly-floating-header">
      <span class="decodly-type">${FORMAT_LABELS[type as DecoderType] || type}</span>
      <button class="decodly-floating-close">&times;</button>
    </div>
    <div class="decodly-floating-content">${escapeHtml(text)}</div>
    <button class="decodly-floating-copy">Copy</button>
  `;
  document.body.appendChild(popup);

  const selection = window.getSelection();
  if (selection?.rangeCount) {
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    popup.style.cssText = `position:fixed;top:${Math.min(rect.bottom + 10, window.innerHeight - 200)}px;left:${Math.min(rect.left, window.innerWidth - 300)}px`;
  }

  popup.querySelector('.decodly-floating-close')?.addEventListener('click', () => popup.remove());
  popup.querySelector('.decodly-floating-copy')?.addEventListener('click', () => {
    navigator.clipboard.writeText(text).then(() => {
      const btn = popup.querySelector('.decodly-floating-copy');
      if (btn) btn.textContent = 'Copied!';
      setTimeout(() => popup.remove(), 1000);
    });
  });
  setTimeout(() => popup.remove(), 10000);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'decode') {
    currentSettings = message.settings || currentSettings;
    scanPage(currentSettings);
  } else if (message.type === 'decodeSelection') {
    const result = decodeWithFormat(message.text, message.format);
    showFloatingResult(result?.decoded || 'Could not decode', result?.type || 'error');
  }
  sendResponse({ success: true });
  return true;
});

/**
 * Check if current page should be skipped
 */
function shouldSkipPage(): boolean {
  const url = window.location.href;
  // Only skip browser internal pages
  if (url.startsWith('chrome://')) return true;
  if (url.startsWith('chrome-extension://')) return true;
  if (url.startsWith('about:')) return true;
  if (url.startsWith('devtools://')) return true;
  if (url.startsWith('edge://')) return true;
  return false;
}

async function init() {
  // Skip special pages
  if (shouldSkipPage()) {
    console.log('Decodly: Skipping special page');
    return;
  }

  try {
    currentSettings = await getSettings();
    console.log('Decodly: Settings loaded', currentSettings);

    if (currentSettings.triggerMode === 'auto') {
      console.log('Decodly: Auto mode, scanning page...');
      scanPage(currentSettings);
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.addedNodes.length) { debouncedScan(); break; }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
    console.log('Decodly: Initialized');
  } catch (e) {
    console.error('Decodly: Init error', e);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
