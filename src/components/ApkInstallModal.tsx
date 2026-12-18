import React from 'react';
import { Download, FileCode2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ApkInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ApkInstallModal: React.FC<ApkInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (!isOpen) return null;

  const handleDownloadCapacitorConfig = () => {
    const config = {
      appId: 'com.nabdm3u.player',
      appName: 'Nabd M3U Player',
      webDir: 'dist',
      server: {
        androidScheme: 'https',
      },
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capacitor.config.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#13161E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-amber-400" />
            <h2 id="apk-modal-title" className="text-base font-bold text-slate-100">
              التثبيت على أندرويد وتحويل APK
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التثبيت"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-300">
          {/* Option 1: Direct PWA Install on Android */}
          <div className="rounded-xl border border-white/10 bg-[#0B0D11] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-100">
              1. تثبيت فوري كتطبيق أندرويد (PWA)
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              يعمل التطبيق كتطبيق مستقل بملء الشاشة على هاتفك الأندرويد مع أيقونة على الشاشة الرئيسية ودعم التشغيل دون حاجة لملف APK خارجي.
            </p>

            {isInstalled ? (
              <p className="text-xs font-semibold text-emerald-400">
                التطبيق مثبّت ويعمل حالياً بوضع التطبيق المستقل.
              </p>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>تثبيت التطبيق الآن</span>
              </button>
            ) : isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed">
                على آيفون/آيباد: اضغط على زر <strong>المشاركة (Share)</strong> في متصفح Safari ثم اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                على هاتفك الأندرويد في متصفح Chrome: افتح قائمة المتصفح (⋮) ثم اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
              </p>
            )}
          </div>

          {/* Option 2: Packaging as native .apk with Capacitor */}
          <div className="rounded-xl border border-white/10 bg-[#0B0D11] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-100">
              2. حزم المشروع إلى ملف APK عبر Capacitor
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              إذا أردت توليد ملف <span className="font-mono-nums text-slate-200">.apk</span> مستقل للتثبيت أو النشر، يمكنك بناء هذه الواجهة عبر Capacitor و Android Studio بالأوامر التالية:
            </p>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-lg border border-white/8 bg-[#13161E] p-3 text-[11px] font-mono-nums text-amber-200"
            >
{`npm run build
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android`}
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/download-project"
                download="nabd-m3u-player.zip"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>تنزيل المشروع كاملاً (ZIP)</span>
              </a>

              <button
                type="button"
                onClick={handleDownloadCapacitorConfig}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#242B39] transition-colors cursor-pointer"
              >
                <FileCode2 className="h-4 w-4 text-amber-400" />
                <span>تنزيل capacitor.config.json</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
