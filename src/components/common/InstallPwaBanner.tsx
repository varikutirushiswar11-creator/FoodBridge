import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPwaBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:max-w-sm z-40 fb-card p-3.5 border-[#168A36] bg-white shadow-lg flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#E6F5E9] text-[#075C27] flex items-center justify-center shrink-0">
          {isIos && !deferredPrompt ? (
            <Share className="w-5 h-5" />
          ) : (
            <Download className="w-5 h-5" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#17231B]">Install FoodBridge App</p>
          <p className="text-[11px] text-[#68746C] leading-snug">
            {isIos && !deferredPrompt
              ? 'Tap Share, then "Add to Home Screen" for quick access.'
              : 'Add to your home screen for an app-like experience.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            onClick={handleInstall}
            className="fb-btn-primary px-3 py-1.5 text-xs"
          >
            Install
          </button>
        )}
        <button
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-lg text-[#68746C] hover:bg-[#F7FAF8]"
          aria-label="Dismiss install prompt"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
