import React, { useMemo, useState } from 'react';
import { Clock, Download, ListVideo, Plus, Smartphone, Star, Tv, WifiOff } from 'lucide-react';
import { ApkInstallModal } from './components/ApkInstallModal';
import { ChannelList } from './components/ChannelList';
import { ImportM3UModal } from './components/ImportM3UModal';
import { PlaylistsManager } from './components/PlaylistsManager';
import { VideoPlayer } from './components/VideoPlayer';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePlaylistStore } from './hooks/usePlaylistStore';
import { usePWAInstall } from './hooks/usePWAInstall';
import type { FilterMode } from './types/m3u';
import { filterChannels, getPlaylistGroups } from './utils/m3uParser';

type AppTab = 'player' | 'playlists' | 'favorites' | 'recent';

export default function App() {
  const {
    playlists,
    activePlaylist,
    activeChannel,
    favoriteIds,
    recentIds,
    prefs,
    setActivePlaylistId,
    selectChannel,
    addPlaylist,
    updatePlaylist,
    deletePlaylist,
    toggleFavorite,
    updatePrefs,
  } = usePlaylistStore();

  const isOnline = useOnlineStatus();
  const { isInstallable, install } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<AppTab>('player');
  const [selectedGroup, setSelectedGroup] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
  const [isApkModalOpen, setIsApkModalOpen] = useState<boolean>(false);

  const channelMode: FilterMode =
    activeTab === 'favorites' ? 'favorites' : activeTab === 'recent' ? 'recent' : 'all';

  const groups = useMemo(() => {
    if (!activePlaylist) return [];
    return getPlaylistGroups(activePlaylist.channels);
  }, [activePlaylist]);

  const filteredChannels = useMemo(() => {
    if (!activePlaylist) return [];
    return filterChannels(activePlaylist.channels, {
      query: searchQuery,
      group: selectedGroup,
      mode: channelMode,
      favoriteIds,
      recentIds,
    });
  }, [activePlaylist, searchQuery, selectedGroup, channelMode, favoriteIds, recentIds]);

  const currentIndex = useMemo(() => {
    if (!activeChannel) return -1;
    return filteredChannels.findIndex((ch) => ch.id === activeChannel.id);
  }, [filteredChannels, activeChannel]);

  const handleNext = () => {
    if (filteredChannels.length === 0) return;
    const nextIdx = currentIndex >= 0 ? (currentIndex + 1) % filteredChannels.length : 0;
    selectChannel(filteredChannels[nextIdx]);
  };

  const handlePrev = () => {
    if (filteredChannels.length === 0) return;
    const prevIdx =
      currentIndex > 0 ? currentIndex - 1 : filteredChannels.length - 1;
    selectChannel(filteredChannels[prevIdx]);
  };

  const handleSelectPlaylist = (playlistId: string) => {
    setActivePlaylistId(playlistId);
    setSelectedGroup('الكل');
    setSearchQuery('');
    const found = playlists.find((p) => p.id === playlistId);
    if (found && found.channels[0]) {
      selectChannel(found.channels[0], found.id);
    }
    setActiveTab('player');
  };

  const handleInstallAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setIsApkModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F3F4F6] flex flex-col pb-20 md:pb-0">
      {/* Top Bar (Strict 3-Zone Contract on Desktop, Compact 52px on Mobile) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 border-b border-white/8 bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('player');
            }}
            className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 font-display"
          >
            نَبض M3U
          </a>

          {/* Zone 2: 4 concise single-line nav links (Desktop) */}
          <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('player')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeTab === 'player'
                  ? 'text-amber-400 font-semibold border-b-2 border-amber-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              المشغل
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playlists')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeTab === 'playlists'
                  ? 'text-amber-400 font-semibold border-b-2 border-amber-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              قوائم التشغيل
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeTab === 'favorites'
                  ? 'text-amber-400 font-semibold border-b-2 border-amber-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              المفضلة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recent')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeTab === 'recent'
                  ? 'text-amber-400 font-semibold border-b-2 border-amber-400'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              السجل
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex min-h-[38px] md:min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة قائمة M3U</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-6 sm:py-5">
        {activeTab === 'playlists' ? (
          <PlaylistsManager
            playlists={playlists}
            activePlaylistId={activePlaylist?.id}
            onSelectPlaylist={handleSelectPlaylist}
            onUpdatePlaylist={updatePlaylist}
            onDeletePlaylist={deletePlaylist}
            onOpenImport={() => setIsImportOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary Anchor: Video Player Stage (7/12 on Desktop) */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-3">
              <VideoPlayer
                channel={activeChannel}
                isFavorite={activeChannel ? favoriteIds.has(activeChannel.id) : false}
                prefs={prefs}
                hasNext={filteredChannels.length > 1}
                hasPrev={filteredChannels.length > 1}
                onToggleFavorite={toggleFavorite}
                onNext={handleNext}
                onPrev={handlePrev}
                onUpdatePrefs={updatePrefs}
              />

              {/* Subtle Android App / APK strip below player (Desktop) */}
              <div className="hidden lg:flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#13161E] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-200">
                    تشغيل كتطبيق على هاتفك الأندرويد
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ثبّت المشغل مباشرة على الشاشة الرئيسية أو صدّر إعدادات APK عبر Capacitor.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="/api/download-project"
                    download="nabd-m3u-player.zip"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-[#242B39] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-amber-400" />
                    <span>تنزيل المشروع (ZIP)</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleInstallAction}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-[#242B39] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Smartphone className="h-4 w-4 text-amber-400" />
                    <span>تثبيت / APK</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Sidebar: Channel Queue & Filters (5/12 on Desktop) */}
            <div className="lg:col-span-5 xl:col-span-4 space-y-3">
              <ChannelList
                playlists={playlists}
                activePlaylist={activePlaylist}
                channels={filteredChannels}
                activeChannelId={activeChannel?.id}
                groups={groups}
                selectedGroup={selectedGroup}
                filterMode={channelMode}
                searchQuery={searchQuery}
                favoriteIds={favoriteIds}
                onSelectPlaylist={handleSelectPlaylist}
                onSelectChannel={(ch) => selectChannel(ch)}
                onSelectGroup={setSelectedGroup}
                onSearchChange={setSearchQuery}
                onToggleFavorite={toggleFavorite}
                onOpenImport={() => setIsImportOpen(true)}
              />

              {/* Android App / APK strip on Mobile placed below channels so channels stay above fold */}
              <div className="flex lg:hidden flex-col gap-3 rounded-2xl border border-white/8 bg-[#13161E] px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-200">
                    تشغيل كتطبيق على هاتفك الأندرويد
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    ثبّت المشغل مباشرة على الشاشة الرئيسية أو صدّر إعدادات APK عبر Capacitor.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="/api/download-project"
                    download="nabd-m3u-player.zip"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-3 py-2 text-xs font-medium text-slate-100 hover:bg-[#242B39] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-amber-400" />
                    <span>تنزيل ZIP</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleInstallAction}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B202B] px-3 py-2 text-xs font-medium text-slate-100 hover:bg-[#242B39] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Smartphone className="h-4 w-4 text-amber-400" />
                    <span>تثبيت / APK</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation Bar (64px height -> combined with 52px header = 13.7% < 15% cap) */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-white/10 bg-[#0B0D11]/95 backdrop-blur-md grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('player')}
          className={`flex flex-col items-center justify-center h-full gap-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'player' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Tv className="h-5 w-5" />
          <span>المشغل</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('playlists')}
          className={`flex flex-col items-center justify-center h-full gap-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'playlists' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <ListVideo className="h-5 w-5" />
          <span>القوائم</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`flex flex-col items-center justify-center h-full gap-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'favorites' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Star className="h-5 w-5" />
          <span>المفضلة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recent')}
          className={`flex flex-col items-center justify-center h-full gap-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'recent' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Clock className="h-5 w-5" />
          <span>السجل</span>
        </button>
      </nav>

      {/* Offline Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#1B1710] px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
        >
          <WifiOff className="h-4 w-4 text-amber-400" />
          <span>لا يوجد اتصال بالإنترنت — القوائم المحفوظة متاحة محلياً</span>
        </div>
      )}

      {/* Modals */}
      <ImportM3UModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={(playlist) => {
          addPlaylist(playlist);
          setSelectedGroup('الكل');
          setSearchQuery('');
          setActiveTab('player');
        }}
      />

      <ApkInstallModal
        isOpen={isApkModalOpen}
        onClose={() => setIsApkModalOpen(false)}
      />
    </div>
  );
}
