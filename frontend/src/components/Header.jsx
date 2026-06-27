'use client';

import { useRouter } from 'next/navigation';
import Avatar from './Avatar';

export default function Header({ roomName, mediaTitle, hostUsername, members = [], isLive, onInvite }) {
  const router = useRouter();
  const count = members.length;

  return (
    <header className="flex justify-between items-center px-4 lg:px-6 py-3 border-b border-gray-900">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => router.push('/')}
          className="w-8 h-8 bg-[#1e1e24] hover:bg-gray-800 rounded flex items-center justify-center transition-colors cursor-pointer border border-gray-800 shrink-0"
          aria-label="Back to rooms"
        >
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-sm lg:text-base font-bold text-white tracking-tight truncate">
          {roomName || 'Room'}
        </h1>
        {mediaTitle && (
          <>
            <span className="hidden md:inline text-gray-700">|</span>
            <span className="hidden md:inline text-xs text-gray-400 truncate max-w-[180px]">
              {mediaTitle}
            </span>
          </>
        )}
        {isLive && (
          <span className="hidden lg:inline-block bg-red-500/20 text-red-500 text-[10px] font-bold px-2 py-0.5 rounded border border-red-500/50 uppercase tracking-wider">
            Live
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        {count > 0 && (
          <div className="hidden sm:flex items-center gap-3">
            <div className="flex -space-x-2">
              {members.slice(0, 3).map((m) => (
                <Avatar key={m.id} name={m.username} size="sm" className="border border-[#0e0e11]" />
              ))}
              {count > 3 && (
                <div className="w-6 h-6 rounded-full bg-[#1e1e24] flex items-center justify-center text-[10px] font-bold text-gray-400 border border-[#0e0e11]">
                  +{count - 3}
                </div>
              )}
            </div>
            <span className="text-xs text-gray-500 font-medium">{count} in room</span>
          </div>
        )}

        <button
          onClick={onInvite}
          className="bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer flex items-center gap-2"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
            />
          </svg>
          Invite
        </button>
      </div>
    </header>
  );
}
