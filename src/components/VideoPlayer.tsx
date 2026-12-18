import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  Check,
  Copy,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AspectRatioMode, M3UChannel, PlayerPreferences, QualityLevel } from '../types/m3u';
import { isHlsUrl } from '../utils/m3uParser';

interface VideoPlayerProps {
  channel?: M3UChannel;
  isFavorite: boolean;
  prefs: PlayerPreferences;
  hasNext: boolean;
  hasPrev: boolean;
  onToggleFavorite: (channelId: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onUpdatePrefs: (patch: Partial<PlayerPreferences>) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  isFavorite,
  prefs,
  hasNext,
  hasPrev,
  onToggleFavorite,
  onNext,
  onPrev,
  onUpdatePrefs,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualities, setQualities] = useState<QualityLevel[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const effectiveUrl = useMemo(() => {
    if (!channel) return '';
    if (prefs.useProxy && /^https?:\/\//i.test(channel.url)) {
      return `/api/proxy-stream?url=${encodeURIComponent(channel.url)}`;
    }
    return channel.url;
  }, [channel, prefs.useProxy]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !channel || !effectiveUrl) return;

    setErrorMsg(null);
    setIsBuffering(true);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsLive(false);
    setQualities([]);
    setSelectedQuality(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let cancelled = false;
    const shouldUseHls = isHlsUrl(channel.url);

    if (shouldUseHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 60,
      });
      hlsRef.current = hls;

      hls.loadSource(effectiveUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        if (cancelled) return;
        const levels: QualityLevel[] = data.levels.map((lvl, idx) => ({
          index: idx,
          height: lvl.height || 0,
          bitrate: lvl.bitrate || 0,
          label: lvl.height ? `${lvl.height}p` : `${Math.round((lvl.bitrate || 0) / 1000)} kbps`,
        }));
        setQualities(levels);
        setIsBuffering(false);
        video.volume = prefs.volume;
        video.muted = prefs.muted;
        video.playbackRate = prefs.playbackRate;
        video.play().catch(() => {
          // Autoplay may be blocked by browser policy; user can click play
        });
      });

      hls.on(Hls.Events.LEVEL_LOADED, (_event, data) => {
        if (cancelled) return;
        setIsLive(Boolean(data.details?.live));
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (cancelled) return;
        if (data.fatal) {
          setIsBuffering(false);
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            setErrorMsg(
              prefs.useProxy
                ? 'تعذر الاتصال بمصدر البث. تحقق من صحة الرابط أو صلاحية البث.'
                : 'تعذر تحميل البث مباشرة (قد يكون محظوراً عبر CORS). جرّب تفعيل خيار "تشغيل عبر الوسيط".'
            );
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setErrorMsg('حدث خطأ غير متوقع أثناء فك تشفير الفيديو.');
          }
        }
      });
    } else if (shouldUseHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = effectiveUrl;
      video.load();
      video.play().catch(() => {});
    } else {
      video.src = effectiveUrl;
      video.load();
      video.play().catch(() => {});
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [channel, effectiveUrl, reloadNonce]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = prefs.volume;
    video.muted = prefs.muted;
    video.playbackRate = prefs.playbackRate;
  }, [prefs.volume, prefs.muted, prefs.playbackRate]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {
        setErrorMsg('تعذر بدء التشغيل. تأكد من الرابط أو جرب تفعيل الوسيط.');
      });
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback((deltaSeconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    const next = Math.max(0, Math.min(video.duration, video.currentTime + deltaSeconds));
    video.currentTime = next;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP error
    }
  }, []);

  const handleQualityChange = (levelIndex: number) => {
    setSelectedQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
    setShowSettingsMenu(false);
  };

  const handleAspectCycle = () => {
    const order: AspectRatioMode[] = ['contain', 'cover', 'fill'];
    const next = order[(order.indexOf(prefs.aspectRatio) + 1) % order.length];
    onUpdatePrefs({ aspectRatio: next });
  };

  const handleCopyUrl = async () => {
    if (!channel) return;
    try {
      await navigator.clipboard.writeText(channel.url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const aspectClass =
    prefs.aspectRatio === 'cover'
      ? 'object-cover'
      : prefs.aspectRatio === 'fill'
      ? 'object-fill'
      : 'object-contain';

  const aspectLabel =
    prefs.aspectRatio === 'cover' ? 'ملء الشاشة' : prefs.aspectRatio === 'fill' ? 'تمديد' : 'تناسب أصلي';

  if (!channel) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#13161E] aspect-video flex flex-col items-center justify-center p-6 text-center">
        <p className="text-base font-medium text-slate-200">اختر قناة أو فيديو للبدء</p>
        <p className="mt-1.5 text-sm text-slate-400">
          يمكنك اختيار قناة من القائمة أو استيراد ملف M3U جديد.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="مشغل الفيديو" className="flex flex-col gap-3">
      <div
        ref={containerRef}
        data-testid="video-stage"
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-black aspect-video shadow-xl"
      >
        <video
          ref={videoRef}
          playsInline
          onClick={togglePlay}
          onPlay={() => {
            setIsPlaying(true);
            setIsBuffering(false);
            setErrorMsg(null);
          }}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            setDuration(d);
            if (d === Infinity) setIsLive(true);
          }}
          onError={() => {
            if (!hlsRef.current) {
              setIsBuffering(false);
              setErrorMsg(
                prefs.useProxy
                  ? 'تعذر تشغيل هذا الفيديو بالصيغة الحالية داخل المتصفح.'
                  : 'تعذر تشغيل الفيديو مباشرة. جرّب تفعيل خيار "تشغيل عبر الوسيط" أسفل المشغل.'
              );
            }
          }}
          className={`h-full w-full cursor-pointer ${aspectClass}`}
        />

        {/* Buffering indicator */}
        {isBuffering && !errorMsg && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45">
            <div className="flex items-center gap-2.5 rounded-xl bg-[#13161E]/90 px-4 py-2.5 border border-white/10 text-sm text-slate-100">
              <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />
              <span>جاري تحميل البث...</span>
            </div>
          </div>
        )}

        {/* Stream Error Overlay */}
        {errorMsg && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D11]/92 p-6 text-center"
          >
            <AlertTriangle className="h-9 w-9 text-amber-400 mb-3" />
            <p className="max-w-md text-sm font-medium text-slate-100 leading-relaxed">{errorMsg}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdatePrefs({ useProxy: !prefs.useProxy });
                  setReloadNonce((n) => n + 1);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-4 py-2 text-xs font-medium text-slate-100 hover:bg-[#242B39] transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                {prefs.useProxy ? 'إيقاف الوسيط وتشغيل مباشر' : 'تشغيل عبر الوسيط (تخطي CORS)'}
              </button>
            </div>
          </div>
        )}

        {/* Bottom Player Controls Overlay */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pt-10 pb-3 sm:px-4">
          {/* Progress Bar (for VOD streams with known duration) */}
          {!isLive && Number.isFinite(duration) && duration > 0 && (
            <div className="mb-2.5 flex items-center gap-2.5" dir="ltr">
              <span className="font-mono-nums text-[11px] font-medium text-slate-200 w-12 text-center">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                aria-label="شريط تقدم الفيديو"
                min={0}
                max={duration}
                step={0.5}
                value={currentTime}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = t;
                  setCurrentTime(t);
                }}
                className="h-1.5 flex-1 cursor-pointer accent-amber-500"
              />
              <span className="font-mono-nums text-[11px] font-medium text-slate-300 w-12 text-center">
                {formatTime(duration)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {/* Primary playback actions */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={onPrev}
                disabled={!hasPrev}
                aria-label="القناة السابقة"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onNext}
                disabled={!hasNext}
                aria-label="القناة التالية"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <SkipBack className="h-4 w-4" />
              </button>

              {!isLive && (
                <>
                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    aria-label="تراجع 10 ثوانٍ"
                    className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    aria-label="تقديم 10 ثوانٍ"
                    className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </>
              )}

              {/* Volume */}
              <div className="flex items-center gap-1.5 mr-1">
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ muted: !prefs.muted })}
                  aria-label={prefs.muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {prefs.muted || prefs.volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="مستوى الصوت"
                  min={0}
                  max={1}
                  step={0.05}
                  value={prefs.muted ? 0 : prefs.volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onUpdatePrefs({ volume: v, muted: v === 0 });
                  }}
                  className="hidden md:block w-20 h-1 cursor-pointer accent-amber-500"
                />
              </div>

              {isLive && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 mr-2 whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                  بث مباشر
                </span>
              )}
            </div>

            {/* Secondary display/quality controls */}
            <div className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={handleAspectCycle}
                aria-label={`تغيير نسبة العرض (${aspectLabel})`}
                className="hidden sm:inline-flex h-9 items-center rounded-xl px-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                {aspectLabel}
              </button>

              <button
                type="button"
                onClick={() => setShowSettingsMenu((s) => !s)}
                aria-label="إعدادات الجودة والسرعة"
                aria-expanded={showSettingsMenu}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={togglePiP}
                aria-label="صورة داخل صورة"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              </button>

              {/* Quality & Speed Popover */}
              {showSettingsMenu && (
                <div className="absolute bottom-12 left-0 z-30 w-56 rounded-xl border border-white/10 bg-[#141820] p-3 shadow-2xl text-right">
                  {qualities.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs font-semibold text-slate-300 mb-1.5">جودة البث (HLS)</p>
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => handleQualityChange(-1)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            selectedQuality === -1
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          تلقائي
                        </button>
                        {qualities.map((q) => (
                          <button
                            key={q.index}
                            type="button"
                            onClick={() => handleQualityChange(q.index)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium font-mono-nums cursor-pointer ${
                              selectedQuality === q.index
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-semibold text-slate-300 mb-1.5">سرعة التشغيل</p>
                    <div className="flex flex-wrap gap-1">
                      {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => {
                            onUpdatePrefs({ playbackRate: rate });
                            setShowSettingsMenu(false);
                          }}
                          className={`rounded-lg px-2 py-1 text-xs font-medium font-mono-nums cursor-pointer ${
                            prefs.playbackRate === rate
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Channel Metadata & Action Strip (Zero-Pill clean typography) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-white/8 bg-[#13161E] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2
            data-testid="active-channel-title"
            className="text-base sm:text-lg font-bold text-slate-100 truncate"
          >
            {channel.name}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
            <span className="whitespace-nowrap">{channel.group || 'عام'}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{isHlsUrl(channel.url) ? 'بث HLS' : 'فيديو مباشر'}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{prefs.useProxy ? 'عبر الوسيط السحابي' : 'اتصال مباشر'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ useProxy: !prefs.useProxy })}
            aria-pressed={prefs.useProxy}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              prefs.useProxy
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#1B202B] text-slate-300 hover:bg-[#242B39]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{prefs.useProxy ? 'الوسيط مفعّل' : 'تفعيل الوسيط'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(channel.id)}
            aria-label={isFavorite ? `إزالة ${channel.name} من المفضلة` : `إضافة ${channel.name} إلى المفضلة`}
            aria-pressed={isFavorite}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isFavorite
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#1B202B] text-slate-300 hover:bg-[#242B39]'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>{isFavorite ? 'في المفضلة' : 'مفضلة'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyUrl}
            aria-label={`نسخ رابط ${channel.name}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202B] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#242B39] transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span className="hidden sm:inline">{copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
