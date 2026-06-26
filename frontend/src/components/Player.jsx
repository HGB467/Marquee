import { useEffect, useState } from 'react';

export default function Player({
  videoRef,
  playing,
  isStarting,
  isPlaying,
  isLooping,
  position,
  duration,
  onPlayToggle,
  onLoopToggle,
  onSeekChange,
  onSeekEnd
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleFullscreen = () => {
    const container = document.getElementById('player-container');
    if (!container) return;
    if (!document.fullscreenElement) {
      container.requestFullscreen().catch(err => console.error(err));
    } else {
      document.exitFullscreen();
    }
  };

  return (
    <div id="player-container" className={`group bg-black/40 backdrop-blur-md overflow-hidden relative flex items-center justify-center shadow-2xl ${isFullscreen ? 'w-full h-full' : 'aspect-video rounded-3xl border border-white/10 ring-1 ring-white/5'}`}>
      <video 
        ref={videoRef} 
        className="w-full h-full object-contain"
        autoPlay 
        playsInline
      />
      
      {playing && (
        <div className={`absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent transition-opacity duration-300 opacity-0 group-hover:opacity-100 ${!isPlaying ? '!opacity-100' : ''}`}>
          <div className="flex flex-col gap-3 w-full">
            <input 
              type="range" 
              min="0" 
              max={duration || 100} 
              step="0.1"
              value={position}
              onChange={onSeekChange}
              onMouseUp={onSeekEnd}
              onTouchEnd={onSeekEnd}
              className="w-full h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer outline-none overflow-hidden [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-0 [&::-webkit-slider-thumb]:h-0 [&::-webkit-slider-thumb]:shadow-[-100vw_0_0_100vw_#3b82f6]"
            />
            <div className="flex items-center justify-between text-sm font-mono text-gray-300">
              <div className="flex items-center gap-6">
                <button onClick={onPlayToggle} className="hover:text-blue-400 transition-colors bg-white/10 p-2 rounded-full hover:bg-white/20 cursor-pointer">
                  {isPlaying ? (
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                  ) : (
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                  )}
                </button>
                <span className="bg-black/50 px-3 py-1.5 rounded-lg border border-white/5 shadow-inner">
                  {formatTime(position)} <span className="text-gray-500 mx-1">/</span> {formatTime(duration)}
                </span>
                
                <button onClick={onLoopToggle} title="Toggle Loop" className={`transition-colors p-2 rounded-full cursor-pointer ${isLooping ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'}`}>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                </button>
              </div>
              
              <div className="flex items-center">
                <button onClick={handleFullscreen} title="Fullscreen" className="transition-colors p-2 rounded-full cursor-pointer bg-white/5 text-gray-400 hover:text-white hover:bg-white/10">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!playing && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-gray-300 backdrop-blur-sm z-10">
          {isStarting ? (
            <>
              <div className="w-16 h-16 mb-6 rounded-full border-4 border-white/10 border-t-blue-500 animate-spin"></div>
              <p className="text-xl font-medium tracking-wide">Starting stream...</p>
            </>
          ) : (
            <>
              <svg className="w-16 h-16 mb-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
              <p className="text-xl font-medium tracking-wide">No media added yet</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
