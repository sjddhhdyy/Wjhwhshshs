import React from 'react';
import { Play, Search, Star, X } from 'lucide-react';
import type { FilterMode, M3UChannel, M3UPlaylist } from '../types/m3u';
import { ChannelAvatar } from './ChannelAvatar';

interface ChannelListProps {
  playlists: M3UPlaylist[];
  activePlaylist?: M3UPlaylist;
  channels: M3UChannel[];
  activeChannelId?: string;
  groups: string[];
  selectedGroup: string;
  filterMode: FilterMode;
  searchQuery: string;
  favoriteIds: Set<string>;
  onSelectPlaylist: (playlistId: string) => void;
  onSelectChannel: (channel: M3UChannel) => void;
  onSelectGroup: (group: string) => void;
  onSearchChange: (query: string) => void;
  onToggleFavorite: (channelId: string) => void;
  onOpenImport: () => void;
}

export const ChannelList: React.FC<ChannelListProps> = ({
  playlists,
  activePlaylist,
  channels,
  activeChannelId,
  groups,
  selectedGroup,
  filterMode,
  searchQuery,
  favoriteIds,
  onSelectPlaylist,
  onSelectChannel,
  onSelectGroup,
  onSearchChange,
  onToggleFavorite,
  onOpenImport,
}) => {
  const modeHeading =
    filterMode === 'favorites'
      ? 'القنوات المفضلة'
      : filterMode === 'recent'
      ? 'المشاهدة مؤخراً'
      : 'قائمة القنوات';

  return (
    <aside
      aria-label="قائمة القنوات والبحث"
      className="flex flex-col rounded-2xl border border-white/8 bg-[#13161E] overflow-hidden lg:h-[calc(100vh-120px)] lg:min-h-[540px]"
    >
      {/* Playlist Selector + Search */}
      <div className="border-b border-white/8 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-100">{modeHeading}</h2>
            <p className="text-xs text-slate-400 font-mono-nums mt-0.5">
              {channels.length} قناة متاحة
            </p>
          </div>

          {playlists.length > 0 && activePlaylist && (
            <label className="sr-only" htmlFor="playlist-select">
              اختر قائمة التشغيل
            </label>
          )}
          {playlists.length > 0 && activePlaylist && (
            <select
              id="playlist-select"
              value={activePlaylist.id}
              onChange={(e) => onSelectPlaylist(e.target.value)}
              className="max-w-[190px] rounded-xl border border-white/10 bg-[#0F1218] px-3 py-2 text-xs font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            >
              {playlists.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.channels.length})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            aria-label="ابحث عن قناة أو تصنيف"
            placeholder="ابحث عن قناة أو فئة..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#0F1218] pr-9 pl-9 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        {groups.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="تصنيفات القنوات">
            {['الكل', ...groups].map((grp) => {
              const active = selectedGroup === grp;
              return (
                <button
                  key={grp}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectGroup(grp)}
                  className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-[#1B202B] text-slate-300 hover:bg-[#232A38] hover:text-slate-100'
                  }`}
                >
                  {grp}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Channel Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/6" data-testid="channel-list">
        {channels.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-200">
              {filterMode === 'favorites'
                ? 'لا توجد قنوات في المفضلة بعد'
                : filterMode === 'recent'
                ? 'لم تشاهد أي قناة في هذه القائمة بعد'
                : 'لا توجد قنوات مطابقة للبحث'}
            </p>
            <p className="mt-1.5 text-xs text-slate-400 max-w-xs leading-relaxed">
              {filterMode === 'favorites'
                ? 'اضغط على أيقونة النجمة بجانب أي قناة لإضافتها إلى مفضلتك.'
                : 'جرّب تغيير كلمة البحث أو أضف قائمة M3U جديدة.'}
            </p>
            <button
              type="button"
              onClick={onOpenImport}
              className="mt-4 min-h-[40px] rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              إضافة قائمة M3U
            </button>
          </div>
        ) : (
          channels.map((ch) => {
            const isActive = ch.id === activeChannelId;
            const isFav = favoriteIds.has(ch.id);

            return (
              <div
                key={ch.id}
                className={`flex items-center gap-2 px-3 py-2 transition-colors ${
                  isActive ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChannel(ch)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-right min-h-[48px] rounded-xl px-1 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <ChannelAvatar name={ch.name} logo={ch.logo} active={isActive} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`truncate text-sm font-medium ${
                          isActive ? 'text-amber-300 font-semibold' : 'text-slate-100'
                        }`}
                      >
                        {ch.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400 truncate">
                      <span>{ch.group || 'عام'}</span>
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-400 font-medium">قيد التشغيل</span>
                        </>
                      )}
                    </div>
                  </div>
                  {isActive && (
                    <Play className="h-4 w-4 shrink-0 text-amber-400 fill-amber-400" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(ch.id)}
                  aria-label={isFav ? `إزالة ${ch.name} من المفضلة` : `إضافة ${ch.name} إلى المفضلة`}
                  aria-pressed={isFav}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
