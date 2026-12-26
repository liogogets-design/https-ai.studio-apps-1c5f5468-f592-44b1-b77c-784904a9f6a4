import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-700 text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 shadow-xs"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-amber-700" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4">
              <h3 className="text-base font-bold text-zinc-900">Install on iPhone / iPad</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                1. Tap the <strong className="text-zinc-900">Share</strong> button in your Safari toolbar.<br />
                2. Scroll down and tap <strong className="text-zinc-900">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Fallback banner / button for desktop browsers or direct app store packaging info
  return (
    <button
      type="button"
      onClick={() => {
        alert(
          'FrameLocker is PWA & App Store ready! You can install this app directly in your browser or package it for iOS App Store and Google Play using Capacitor.'
        );
      }}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
    >
      <Smartphone className="w-3.5 h-3.5 text-amber-700" />
      <span>App Store Ready</span>
    </button>
  );
}
