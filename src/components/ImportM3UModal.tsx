import React, { useState } from 'react';
import { FileText, Link2, Loader2, Upload, X } from 'lucide-react';
import type { M3UPlaylist } from '../types/m3u';
import { isValidStreamUrl, parseM3UContent } from '../utils/m3uParser';

interface ImportM3UModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (playlist: M3UPlaylist) => void;
}

type ImportTab = 'url' | 'file' | 'text';

export const ImportM3UModal: React.FC<ImportM3UModalProps> = ({ isOpen, onClose, onImport }) => {
  const [tab, setTab] = useState<ImportTab>('url');
  const [playlistName, setPlaylistName] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setError(null);
    setIsLoading(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'url') {
      const trimmedUrl = urlInput.trim();
      if (!trimmedUrl) {
        setError('يرجى إدخال رابط ملف M3U أو رابط بث M3U8 / MP4.');
        return;
      }
      if (!isValidStreamUrl(trimmedUrl)) {
        setError('صيغة الرابط غير صالحة. يجب أن يبدأ الرابط بـ http:// أو https://');
        return;
      }

      setIsLoading(true);
      try {
        // Check if user pasted a direct video/HLS stream URL vs an M3U playlist
        const lower = trimmedUrl.split('?')[0].toLowerCase();
        const isDirectMedia =
          lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mkv');

        let rawM3U = '';
        if (isDirectMedia) {
          rawM3U = `#EXTM3U\n#EXTINF:-1,${playlistName.trim() || 'فيديو مباشر'}\n${trimmedUrl}`;
        } else {
          const resp = await fetch(`/api/proxy-m3u?url=${encodeURIComponent(trimmedUrl)}`);
          if (!resp.ok) {
            const data = (await resp.json().catch(() => ({}))) as { error?: string };
            throw new Error(data.error || 'تعذر جلب الرابط من الخادم.');
          }
          const fetchedText = await resp.text();
          // If it's an HLS media/master playlist (#EXT-X-STREAM-INF or #EXT-X-TARGETDURATION), treat URL itself as playable channel!
          if (
            fetchedText.includes('#EXT-X-TARGETDURATION') ||
            fetchedText.includes('#EXT-X-STREAM-INF') ||
            fetchedText.includes('#EXT-X-MEDIA-SEQUENCE')
          ) {
            rawM3U = `#EXTM3U\n#EXTINF:-1,${playlistName.trim() || 'بث HLS مباشر'}\n${trimmedUrl}`;
          } else {
            rawM3U = fetchedText;
          }
        }

        const parsed = parseM3UContent(rawM3U);
        if (parsed.channels.length === 0) {
          setError(parsed.errors[0] || 'لم يتم العثور على قنوات صالحة داخل الرابط.');
          setIsLoading(false);
          return;
        }

        const now = Date.now();
        onImport({
          id: `pl_${now.toString(36)}`,
          name: playlistName.trim() || 'قائمة من رابط',
          sourceType: 'url',
          sourceUrl: trimmedUrl,
          channels: parsed.channels,
          createdAt: now,
          updatedAt: now,
        });
        setUrlInput('');
        setPlaylistName('');
        resetAndClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تحميل الرابط.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (tab === 'file') {
      if (!fileContent.trim()) {
        setError('يرجى اختيار ملف بصيغة .m3u أو .m3u8 أولاً.');
        return;
      }
      const parsed = parseM3UContent(fileContent);
      if (parsed.channels.length === 0) {
        setError(parsed.errors[0] || 'الملف المختار لا يحتوي على قنوات M3U صالحة.');
        return;
      }
      const now = Date.now();
      onImport({
        id: `pl_${now.toString(36)}`,
        name: playlistName.trim() || fileName.replace(/\.(m3u8?|txt)$/i, '') || 'ملف محلي',
        sourceType: 'file',
        channels: parsed.channels,
        createdAt: now,
        updatedAt: now,
      });
      setFileContent('');
      setFileName('');
      setPlaylistName('');
      resetAndClose();
      return;
    }

    // Text tab
    if (!textInput.trim()) {
      setError('يرجى لصق نص قائمة M3U أو روابط البث في الحقل أدناه.');
      return;
    }
    const parsed = parseM3UContent(textInput);
    if (parsed.channels.length === 0) {
      setError(parsed.errors[0] || 'لم يتم العثور على قنوات أو روابط فيديو صالحة.');
      return;
    }
    const now = Date.now();
    onImport({
      id: `pl_${now.toString(36)}`,
      name: playlistName.trim() || 'قائمة مخصصة',
      sourceType: 'text',
      channels: parsed.channels,
      createdAt: now,
      updatedAt: now,
    });
    setTextInput('');
    setPlaylistName('');
    resetAndClose();
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (!playlistName.trim()) {
      setPlaylistName(file.name.replace(/\.(m3u8?|txt)$/i, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileContent(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      setError('تعذر قراءة الملف من جهازك.');
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#13161E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <h2 id="import-modal-title" className="text-base font-bold text-slate-100">
            إضافة قائمة تشغيل M3U
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق نافذة الاستيراد"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Segmented Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0B0D11] p-1 border border-white/8">
            <button
              type="button"
              onClick={() => {
                setTab('url');
                setError(null);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === 'url' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>رابط URL</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('file');
                setError(null);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === 'file' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>ملف من الجهاز</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('text');
                setError(null);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === 'text' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>لصق نص M3U</span>
            </button>
          </div>

          {/* Playlist Name */}
          <div>
            <label htmlFor="playlist-name-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              اسم القائمة (اختياري)
            </label>
            <input
              id="playlist-name-input"
              type="text"
              placeholder="مثال: قنوات الرياضة أو قائمة أفلامي"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#0B0D11] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            />
          </div>

          {tab === 'url' && (
            <div>
              <label htmlFor="m3u-url-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                رابط M3U أو M3U8 أو رابط فيديو مباشر
              </label>
              <input
                id="m3u-url-input"
                type="url"
                dir="ltr"
                placeholder="https://example.com/playlist.m3u8"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#0B0D11] px-3.5 py-2 text-sm text-slate-100 font-mono-nums placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
              />
            </div>
          )}

          {tab === 'file' && (
            <div>
              <label
                htmlFor="m3u-file-input"
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#0B0D11] px-4 py-7 text-center cursor-pointer hover:border-amber-500/60 transition-colors"
              >
                <Upload className="h-7 w-7 text-amber-400 mb-2" />
                <span className="text-sm font-medium text-slate-200">
                  {fileName || 'اختر ملف .m3u أو .m3u8 من هاتفك أو حاسوبك'}
                </span>
                <span className="mt-1 text-xs text-slate-400">
                  تتم قراءة الملف محلياً على جهازك بأمان تام
                </span>
                <input
                  id="m3u-file-input"
                  type="file"
                  accept=".m3u,.m3u8,.txt,audio/x-mpegurl,application/vnd.apple.mpegurl"
                  onChange={handleFilePick}
                  className="sr-only"
                />
              </label>
            </div>
          )}

          {tab === 'text' && (
            <div>
              <label htmlFor="m3u-text-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                الصق محتوى #EXTM3U أو روابط القنوات
              </label>
              <textarea
                id="m3u-text-input"
                rows={5}
                dir="ltr"
                placeholder={'#EXTM3U\n#EXTINF:-1 group-title="أخبار",اسم القناة\nhttps://example.com/live/stream.m3u8'}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0D11] p-3 text-xs text-slate-100 font-mono-nums placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="min-h-[42px] rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isLoading ? 'جاري التحميل...' : 'استيراد وتشغيل'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
