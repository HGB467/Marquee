'use client';

import { useState } from 'react';

export default function InviteModal({ roomName, onClose }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== 'undefined' ? window.location.href : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={onClose}>
      <div
        className="w-full max-w-md bg-[#16161b] border border-gray-800 rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-base font-bold">Invite by link</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
        <p className="text-xs text-gray-400 mb-5">
          Anyone with this link can join{' '}
          <span className="text-gray-200 font-semibold">{roomName || 'this room'}</span> right away.
          Share it however you like.
        </p>

        <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
          Room link
        </label>
        <div className="flex items-center gap-2 mt-2">
          <input
            readOnly
            value={link}
            className="flex-1 bg-[#1e1e24] text-gray-300 border border-gray-800 rounded-lg py-2.5 px-3 text-sm focus:outline-none truncate"
          />
          <button
            onClick={copy}
            className="bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-bold py-2.5 px-4 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      </div>
    </div>
  );
}
