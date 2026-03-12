import { DEFAULT_SETTINGS } from '../utils/types';

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get('settings', (result) => {
    if (!result.settings) {
      chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
    }
  });
  createContextMenus();
});

function createContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'decodly-parent', title: 'Decodly - Decode', contexts: ['selection'] });

    const formats = [
      { id: 'auto', title: 'Auto Detect' },
      { id: 'jwt', title: 'JWT' },
      { id: 'timestamp', title: 'Timestamp' },
      { id: 'base64', title: 'Base64' },
      { id: 'hex', title: 'Hex' },
      { id: 'url', title: 'URL Decode' },
      { id: 'unicode', title: 'Unicode' },
      { id: 'html', title: 'HTML Entities' },
    ];

    formats.forEach((item) => {
      chrome.contextMenus.create({
        id: `decodly-${item.id}`,
        title: item.title,
        parentId: 'decodly-parent',
        contexts: ['selection'],
      });
    });
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!info.menuItemId?.toString().startsWith('decodly-') || !tab?.id) return;
  const format = info.menuItemId.toString().replace('decodly-', '');
  chrome.tabs.sendMessage(tab.id, { type: 'decodeSelection', text: info.selectionText, format });
});

chrome.action.onClicked.addListener(async (tab) => {
  const result = await chrome.storage.sync.get('settings');
  const settings = (result.settings as typeof DEFAULT_SETTINGS) || DEFAULT_SETTINGS;
  if (settings.triggerMode === 'icon' && tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: 'decode', settings });
  }
});

createContextMenus();
