import { useState, useEffect } from 'react';
import { Settings, DEFAULT_SETTINGS, DecoderType, FORMAT_LABELS, FORMAT_COLORS } from '../utils/types';
import { getSettings, saveSettings } from '../utils/storage';

export default function Popup() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState('');

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const updateSettings = async (newSettings: Settings) => {
    setSettings(newSettings);
    await saveSettings(newSettings);
    setStatus('Saved');
    setTimeout(() => setStatus(''), 2000);
  };

  const decodeNow = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, { type: 'decode', settings });
      setStatus('Decoding...');
      setTimeout(() => setStatus(''), 2000);
    }
  };

  const toggleFormat = (format: DecoderType) => {
    const enabled = settings.enabledFormats.includes(format)
      ? settings.enabledFormats.filter((f) => f !== format)
      : [...settings.enabledFormats, format];
    updateSettings({ ...settings, enabledFormats: enabled });
  };

  return (
    <div className="popup">
      <header className="header">
        <h1 className="title">Decodly</h1>
        <span className="version">v1.2.0</span>
      </header>

      <section className="section">
        <h2 className="section-title">Trigger Mode</h2>
        <div className="options">
          {(['auto', 'icon', 'contextMenu'] as const).map((mode) => (
            <label key={mode} className="option">
              <input
                type="radio"
                name="triggerMode"
                checked={settings.triggerMode === mode}
                onChange={() => updateSettings({ ...settings, triggerMode: mode })}
              />
              <span className="option-content">
                <span className="option-label">
                  {mode === 'auto' ? 'Auto Decode' : mode === 'icon' ? 'Click Icon' : 'Right-Click Menu'}
                </span>
                <span className="option-desc">
                  {mode === 'auto' ? 'Automatically decode on page load' :
                   mode === 'icon' ? 'Click extension icon to decode' : 'Select text and right-click'}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Display Style</h2>
        <div className="options">
          {(['inline', 'replace', 'tooltip'] as const).map((style) => (
            <label key={style} className="option">
              <input
                type="radio"
                name="displayStyle"
                checked={settings.displayStyle === style}
                onChange={() => updateSettings({ ...settings, displayStyle: style })}
              />
              <span className="option-content">
                <span className="option-label">
                  {style === 'inline' ? 'Inline Badge' : style === 'replace' ? 'Replace' : 'Tooltip'}
                </span>
                <span className="option-desc">
                  {style === 'inline' ? 'Show decoded next to original' :
                   style === 'replace' ? 'Replace original text' : 'Show on hover'}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Enabled Formats</h2>
        <div className="formats">
          {(Object.keys(FORMAT_LABELS) as DecoderType[]).map((format) => (
            <label key={format} className="format-toggle">
              <input
                type="checkbox"
                checked={settings.enabledFormats.includes(format)}
                onChange={() => toggleFormat(format)}
              />
              <span className="format-badge" style={{ borderColor: FORMAT_COLORS[format], color: FORMAT_COLORS[format] }}>
                {FORMAT_LABELS[format]}
              </span>
            </label>
          ))}
        </div>
      </section>

      <footer className="footer">
        <button className="btn btn-primary" onClick={decodeNow}>Decode Now</button>
        {status && <span className="status">{status}</span>}
      </footer>
    </div>
  );
}
