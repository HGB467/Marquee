'use client';

import { use } from 'react';
import Header from '../../../components/Header';
import Uploader from '../../../components/Uploader';
import Player from '../../../components/Player';
import { useWatchParty } from '../../../hooks/useWatchParty';

export default function RoomPage({ params }) {
  const unwrappedParams = use(params);
  const roomId = unwrappedParams.id;
  
  const {
    socket,
    videoRef,
    playing,
    isStarting,
    isPlaying,
    isLooping,
    position,
    duration,
    togglePlay,
    handleSeekChange,
    handleSeekEnd,
    toggleLoop,
    handleUploadComplete
  } = useWatchParty(roomId);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white p-6 md:p-12 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        <Header roomId={roomId} isConnected={!!socket} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Player 
              videoRef={videoRef}
              playing={playing}
              isStarting={isStarting}
              isPlaying={isPlaying}
              isLooping={isLooping}
              position={position}
              duration={duration}
              onPlayToggle={togglePlay}
              onLoopToggle={toggleLoop}
              onSeekChange={handleSeekChange}
              onSeekEnd={handleSeekEnd}
            />
          </div>

          <div className="space-y-6">
            <Uploader 
              socket={socket} 
              roomId={roomId} 
              onUploadComplete={handleUploadComplete} 
            />
          </div>
        </div>
      </div>
    </div>
  );
}
