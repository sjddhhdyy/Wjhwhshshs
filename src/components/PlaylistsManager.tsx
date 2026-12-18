import React, { useState } from 'react';
import { Download, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { M3UChannel, M3UPlaylist } from '../types/m3u';
import { parseM3UContent, serializePlaylistToM3U } from '../utils/m3uParser';

interface PlaylistsManagerProps {
  playlists: M3UPlaylist[];
  activePlaylistId?: string;
  onSelectPlaylist: (playlistId: string) => void;
  onUpdatePlaylist: (playlistId: string, channels: M3UChannel[]) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onOpenImport: () => void;
}

export const PlaylistsManager: React.FC<PlaylistsManagerProps> = ({
  playlists,
  activePlaylistId,
  onSelectPlaylist,
  onUpdatePlaylist,
  onDeletePlaylist,
  onOpenImport,
}) => {
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleExportM3U = (playlist: M3UPlaylist) => {
    const m3uText = serializePlaylistToM3U(playlist.channels);
    const blob = new Blob([m3uText], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name.replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'playlist'}.m3u`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRefreshUrlPlaylist = async (playlist: M3UPlaylist) => {
    if (!playlist.sourceUrl) return;
    setStatusError(null);
    setRefreshingId(playlist.id);
    try {
      const resp = await fetch(`/api/proxy-m3u?url=${encodeURIComponent(playlist.sourceUrl)}`);
      if (!resp.ok) {
        throw new Error('تعذر تحديث القائمة من الرابط المصدر.');
      }
      const text = await resp.text();
      const parsed = parseM3UContent(text);
      if (parsed.channels.length === 0) {
        throw new Error('لم يعد الرابط يحتوي على قنوات صالحة.');
      }
      onUpdatePlaylist(playlist.id, parsed.channels);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'فشل تحديث القائمة.');
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <section aria-label="إدارة قوائم التشغيل" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100">قوائم التشغيل المحفوظة</h1>
          <p className="mt-1 text-sm text-slate-400">
            أدر قوائم M3U الخاصة بك، حدّث الروابط البعيدة، أو صدّر أي قائمة كملف جاهز.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة قائمة جديدة</span>
        </button>
      </div>

      {statusError && (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {statusError}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {playlists.map((pl) => {
          const isActive = pl.id === activePlaylistId;
          const sourceLabel =
            pl.sourceType === 'builtin'
              ? 'مضمنة'
              : pl.sourceType === 'url'
              ? 'رابط بعيد'
              : pl.sourceType === 'file'
              ? 'ملف محلي'
              : 'نص مخصص';

          return (
            <article
              key={pl.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                isActive
                  ? 'border-amber-500/50 bg-[#171B24]'
                  : 'border-white/8 bg-[#13161E]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-100 truncate">{pl.name}</h2>
                  {isActive && (
                    <span className="text-xs font-semibold text-amber-400 whitespace-nowrap">
                      نشطة حالياً
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono-nums">{pl.channels.length} قناة</span>
                  <span aria-hidden="true">·</span>
                  <span>{sourceLabel}</span>
                </div>

                {pl.sourceUrl && (
                  <p dir="ltr" className="mt-2 truncate text-[11px] font-mono-nums text-slate-500">
                    {pl.sourceUrl}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                <button
                  type="button"
                  onClick={() => onSelectPlaylist(pl.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>فتح في المشغل</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportM3U(pl)}
                  aria-label={`تصدير ${pl.name} كملف M3U`}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202B] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#232A38] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تصدير</span>
                </button>

                {pl.sourceUrl && (
                  <button
                    type="button"
                    onClick={() => handleRefreshUrlPlaylist(pl)}
                    disabled={refreshingId === pl.id}
                    aria-label={`تحديث ${pl.name}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B202B] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#232A38] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingId === pl.id ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                )}

                {playlists.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(pl.id)}
                    aria-label={`حذف ${pl.name}`}
                    className="mr-auto flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
