export interface M3UChannel {
  id: string;
  name: string;
  url: string;
  group: string;
  logo?: string;
  tvgId?: string;
  tvgName?: string;
  duration?: number;
  userAgent?: string;
  referer?: string;
}

export interface M3UPlaylist {
  id: string;
  name: string;
  sourceType: 'builtin' | 'url' | 'file' | 'text';
  sourceUrl?: string;
  channels: M3UChannel[];
  createdAt: number;
  updatedAt: number;
}

export type FilterMode = 'all' | 'favorites' | 'recent';

export type AspectRatioMode = 'contain' | 'cover' | 'fill';

export interface QualityLevel {
  index: number;
  height: number;
  bitrate: number;
  label: string;
}

export interface PlayerPreferences {
  volume: number;
  muted: boolean;
  playbackRate: number;
  aspectRatio: AspectRatioMode;
  useProxy: boolean;
}
