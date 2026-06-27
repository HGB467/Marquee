'use client';

import { useState } from 'react';

function formatTime(secs) {
  if (!secs || isNaN(secs)) return '0:00';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Player({
  videoRef,
  playing,
  isStarting,
  isPlaying,
  isLooping,
  position,
  duration,
  isHost,
  onPlayToggle,
  onStopPlaying,
  onLoopToggle,
  onSeekChange,
  onSeekEnd,
  onSeekTo,
}) {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);

  const progressPct = duration ? Math.min((position / duration) * 100, 100) : 0;

  const applyVolume = (value) => {
    setVolume(value);
    if (videoRef.current) {
      videoRef.current.volume = value;
      videoRef.current.muted = value === 0;
    }
    setMuted(value === 0);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  const toggleFullscreen = () => {
    const el = videoRef.current?.parentElement;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  };

  const skip = (delta) => {
    if (!isHost || !onSeekTo) return;
    const next = Math.max(0, Math.min(duration || 0, (position || 0) + delta));
    onSeekTo(next);
  };

  return (
    <div className="w-full h-full relative group bg-black flex items-center justify-center">
      <video ref={videoRef} className="w-full h-full object-contain" playsInline />

      {!playing && !isStarting && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <div className="w-16 h-16 bg-[#1e1e24] rounded-2xl flex items-center justify-center mb-6 shadow-xl border border-white/5">
            <svg className="w-8 h-8 text-gray-500 ml-1" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-200 mb-2">Nothing playing yet</h2>
          <p className="text-sm text-gray-500 max-w-xs">
            {isHost
              ? 'Add a video in the Media tab, then press play to start it for everyone.'
              : 'Waiting for the host to start a video.'}
          </p>
        </div>
      )}

      {isStarting && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20">
          <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {playing && (
        <div className="absolute bottom-0 left-0 right-0 p-4 lg:p-6 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300 flex flex-col gap-4 z-20">
          <div className="relative flex items-center">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={position || 0}
              disabled={!isHost}
              onChange={onSeekChange}
              onMouseUp={onSeekEnd}
              onTouchEnd={onSeekEnd}
              className="absolute inset-0 w-full h-full opacity-0 z-10 disabled:cursor-not-allowed cursor-pointer"
            />
            <div className="w-full h-1.5 lg:h-1 bg-gray-600/50 rounded-full overflow-hidden">
              <div className="h-full bg-yellow-500 rounded-full" style={{ width: `${progressPct}%` }} />
            </div>
            <div
              className="absolute h-3 w-3 bg-white rounded-full shadow pointer-events-none top-1/2 -translate-y-1/2"
              style={{ left: `calc(${progressPct}% - 6px)` }}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 lg:gap-5">
              <button
                onClick={() => skip(-10)}
                disabled={!isHost}
                title="Back 10s"
                className="hidden sm:block text-gray-300 hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                </svg>
              </button>

              <button
                onClick={onPlayToggle}
                disabled={!isHost}
                title={isHost ? '' : 'Only the host can control playback'}
                className="w-10 h-10 lg:w-12 lg:h-12 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                {isPlaying ? (
                  <svg className="w-5 h-5 lg:w-6 lg:h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 lg:w-6 lg:h-6 ml-1" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              <button
                onClick={onStopPlaying}
                disabled={!isHost}
                title={isHost ? 'Stop playing' : 'Only the host can control playback'}
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-300 hover:text-white hover:bg-red-500/20 hover:border-red-500/40 border border-transparent transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:border-transparent"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h12v12H6z" />
                </svg>
              </button>

              <button
                onClick={() => skip(10)}
                disabled={!isHost}
                title="Forward 10s"
                className="hidden sm:block text-gray-300 hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                </svg>
              </button>

              <button
                onClick={onLoopToggle}
                disabled={!isHost}
                aria-pressed={isLooping}
                title={isHost ? 'Loop' : 'Only the host can control playback'}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isLooping
                    ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40'
                    : 'text-gray-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h5M20 20v-5h-5M5.5 15A7 7 0 0017 18.3L20 15M18.5 9A7 7 0 007 5.7L4 9"
                  />
                </svg>
              </button>

              <div className="flex items-center gap-2">
                <button onClick={toggleMute} className="text-gray-300 hover:text-white cursor-pointer">
                  {muted || volume === 0 ? (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M16.5 12A4.5 4.5 0 0014 8v2.2l2.45 2.45c.03-.21.05-.42.05-.65zM4 9v6h4l5 5V4L8 9H4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 8v8a4.5 4.5 0 002.5-4z" />
                    </svg>
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={muted ? 0 : volume}
                  onChange={(e) => applyVolume(parseFloat(e.target.value))}
                  className="hidden lg:block w-16 accent-yellow-500 cursor-pointer"
                />
              </div>

              <div className="text-gray-300 text-xs lg:text-sm font-medium tabular-nums">
                {formatTime(position)} <span className="opacity-50">/ {formatTime(duration)}</span>
              </div>

              <div className="hidden lg:flex items-center gap-2 bg-[#1e1e24]/80 px-3 py-1 rounded text-[10px] uppercase font-bold text-green-400 border border-green-500/20 tracking-wider">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                Everyone in sync
              </div>
            </div>

            <div className="flex items-center gap-4 lg:gap-5 text-gray-400">
              <button onClick={toggleFullscreen} className="hover:text-white transition-colors cursor-pointer">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
