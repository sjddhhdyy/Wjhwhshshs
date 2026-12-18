import { useCallback, useEffect, useMemo, useState } from 'react';
import { createBuiltinPlaylist } from '../data/defaultPlaylists';
import type { M3UChannel, M3UPlaylist, PlayerPreferences } from '../types/m3u';

const STORAGE_KEYS = {
  playlists: 'nabd_m3u_playlists_v1',
  activePlaylistId: 'nabd_m3u_active_playlist_v1',
  activeChannelId: 'nabd_m3u_active_channel_v1',
  favorites: 'nabd_m3u_favorites_v1',
  recent: 'nabd_m3u_recent_v1',
  prefs: 'nabd_m3u_prefs_v1',
};

const DEFAULT_PREFS: PlayerPreferences = {
  volume: 0.9,
  muted: false,
  playbackRate: 1,
  aspectRatio: 'contain',
  useProxy: false,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function usePlaylistStore() {
  const [playlists, setPlaylists] = useState<M3UPlaylist[]>(() => {
    const stored = safeReadJson<M3UPlaylist[]>(STORAGE_KEYS.playlists, []);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return [createBuiltinPlaylist()];
  });

  const [activePlaylistId, setActivePlaylistId] = useState<string>(() => {
    return safeReadJson<string>(STORAGE_KEYS.activePlaylistId, '');
  });

  const [activeChannelId, setActiveChannelId] = useState<string>(() => {
    return safeReadJson<string>(STORAGE_KEYS.activeChannelId, '');
  });

  const [favoriteIdsList, setFavoriteIdsList] = useState<string[]>(() => {
    const stored = safeReadJson<string[]>(STORAGE_KEYS.favorites, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [recentIds, setRecentIds] = useState<string[]>(() => {
    const stored = safeReadJson<string[]>(STORAGE_KEYS.recent, []);
    return Array.isArray(stored) ? stored : [];
  });

  const [prefs, setPrefs] = useState<PlayerPreferences>(() => {
    const stored = safeReadJson<Partial<PlayerPreferences>>(STORAGE_KEYS.prefs, {});
    return { ...DEFAULT_PREFS, ...stored };
  });

  const activePlaylist = useMemo(() => {
    return playlists.find((p) => p.id === activePlaylistId) || playlists[0];
  }, [playlists, activePlaylistId]);

  const activeChannel = useMemo(() => {
    if (!activePlaylist) return undefined;
    return (
      activePlaylist.channels.find((ch) => ch.id === activeChannelId) ||
      activePlaylist.channels[0]
    );
  }, [activePlaylist, activeChannelId]);

  const favoriteIds = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
    } catch {
      // Ignore storage quota issues
    }
  }, [playlists]);

  useEffect(() => {
    if (activePlaylist) {
      localStorage.setItem(STORAGE_KEYS.activePlaylistId, JSON.stringify(activePlaylist.id));
    }
  }, [activePlaylist]);

  useEffect(() => {
    if (activeChannel) {
      localStorage.setItem(STORAGE_KEYS.activeChannelId, JSON.stringify(activeChannel.id));
    }
  }, [activeChannel]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIdsList));
  }, [favoriteIdsList]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(recentIds));
  }, [recentIds]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
  }, [prefs]);

  const selectChannel = useCallback((channel: M3UChannel, playlistId?: string) => {
    if (playlistId) {
      setActivePlaylistId(playlistId);
    }
    setActiveChannelId(channel.id);
    setRecentIds((prev) => {
      const next = [channel.id, ...prev.filter((id) => id !== channel.id)];
      return next.slice(0, 30);
    });
  }, []);

  const addPlaylist = useCallback((playlist: M3UPlaylist) => {
    setPlaylists((prev) => [playlist, ...prev]);
    setActivePlaylistId(playlist.id);
    if (playlist.channels[0]) {
      setActiveChannelId(playlist.channels[0].id);
    }
  }, []);

  const updatePlaylist = useCallback((playlistId: string, channels: M3UChannel[]) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, channels, updatedAt: Date.now() } : p
      )
    );
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => {
      const remaining = prev.filter((p) => p.id !== playlistId);
      if (remaining.length === 0) {
        return [createBuiltinPlaylist()];
      }
      return remaining;
    });
  }, []);

  const toggleFavorite = useCallback((channelId: string) => {
    setFavoriteIdsList((prev) =>
      prev.includes(channelId)
        ? prev.filter((id) => id !== channelId)
        : [channelId, ...prev]
    );
  }, []);

  const updatePrefs = useCallback((patch: Partial<PlayerPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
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
  };
}
