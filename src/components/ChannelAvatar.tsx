import React, { useState } from 'react';
import { Tv } from 'lucide-react';

interface ChannelAvatarProps {
  name: string;
  logo?: string;
  active?: boolean;
}

export const ChannelAvatar: React.FC<ChannelAvatarProps> = ({ name, logo, active }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();

  if (logo && !imgFailed) {
    return (
      <div
        className={`h-10 w-10 shrink-0 overflow-hidden rounded-xl border flex items-center justify-center bg-[#0F1218] ${
          active ? 'border-amber-500/60' : 'border-white/10'
        }`}
      >
        <img
          src={logo}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center text-xs font-semibold ${
        active
          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
          : 'border-white/10 bg-[#1B202B] text-slate-300'
      }`}
      aria-hidden="true"
    >
      {initials || <Tv className="h-4 w-4" />}
    </div>
  );
};
