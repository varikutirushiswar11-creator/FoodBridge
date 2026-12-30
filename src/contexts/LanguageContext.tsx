import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TELUGU_UI_DICT } from '../i18n/teluguDictionary';

export type AppLanguage = 'en' | 'te';

interface LanguageContextValue {
  lang: AppLanguage;
  toggleLanguage: () => void;
  setLanguage: (next: AppLanguage) => void;
  t: (englishText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const originalTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLElement, string>();

// Build case-insensitive lookup map for resilient matching across CSS uppercase/title variants
const LOWERCASE_DICT = new Map<string, string>(
  Object.entries(TELUGU_UI_DICT).map(([k, v]) => [k.toLowerCase(), v])
);

function translateTextString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const direct = TELUGU_UI_DICT[trimmed] || LOWERCASE_DICT.get(trimmed.toLowerCase());
  if (!direct) return null;
  const leading = raw.slice(0, raw.indexOf(trimmed));
  const trailing = raw.slice(raw.indexOf(trimmed) + trimmed.length);
  return `${leading}${direct}${trailing}`;
}

function applyDomTranslations(root: Node, targetLang: AppLanguage): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parentEl = node.parentElement;
    if (
      parentEl &&
      !['SCRIPT', 'STYLE', 'CODE', 'PRE'].includes(parentEl.tagName) &&
      !parentEl.closest('[data-no-translate="true"]')
    ) {
      if (targetLang === 'te') {
        if (!originalTextMap.has(node)) {
          originalTextMap.set(node, node.nodeValue || '');
        }
        const sourceText = originalTextMap.get(node) || node.nodeValue || '';
        const translated = translateTextString(sourceText);
        if (translated && node.nodeValue !== translated) {
          node.nodeValue = translated;
        }
      } else if (originalTextMap.has(node)) {
        const orig = originalTextMap.get(node)!;
        if (node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  if (root instanceof HTMLElement || root instanceof Document) {
    const inputs = (root instanceof Document ? root.body : root)?.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >('input[placeholder], textarea[placeholder]');
    inputs?.forEach((el) => {
      if (targetLang === 'te') {
        if (!originalPlaceholderMap.has(el)) {
          originalPlaceholderMap.set(el, el.placeholder);
        }
        const origPh = originalPlaceholderMap.get(el) || el.placeholder;
        const translated = translateTextString(origPh);
        if (translated) el.placeholder = translated;
      } else if (originalPlaceholderMap.has(el)) {
        el.placeholder = originalPlaceholderMap.get(el)!;
      }
    });
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      return localStorage.getItem('foodbridge_lang') === 'te' ? 'te' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLanguage = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem('foodbridge_lang', next);
    } catch {}
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(lang === 'en' ? 'te' : 'en');
  }, [lang, setLanguage]);

  const t = useCallback(
    (englishText: string) => {
      if (lang !== 'te') return englishText;
      return (
        TELUGU_UI_DICT[englishText] ||
        LOWERCASE_DICT.get(englishText.trim().toLowerCase()) ||
        englishText
      );
    },
    [lang]
  );

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;
    document.documentElement.lang = lang === 'te' ? 'te' : 'en';
    applyDomTranslations(document.body, lang);

    if (lang !== 'te') return;

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              applyDomTranslations(n, 'te');
            }
          });
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, toggleLanguage, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
