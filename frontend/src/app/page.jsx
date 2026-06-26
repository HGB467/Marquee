'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const [roomId, setRoomId] = useState('');
  const router = useRouter();

  const handleCreate = () => {
    const id = Math.random().toString(36).substring(7);
    router.push(`/room/${id}`);
  };

  const handleJoin = () => {
    if (roomId.trim()) {
      router.push(`/room/${roomId}`);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-600/20 rounded-full blur-3xl" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-purple-600/20 rounded-full blur-3xl" />

      <div className="relative backdrop-blur-xl bg-white/5 p-8 rounded-2xl shadow-2xl border border-white/10 max-w-md w-full transition-all duration-300 hover:shadow-blue-500/10">
        <h1 className="text-4xl font-extrabold mb-8 text-center bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
          Watch Party
        </h1>
        
        <button 
          onClick={handleCreate}
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 font-semibold py-4 px-6 rounded-xl mb-6 transition-all duration-300 transform hover:scale-[1.02] active:scale-95 shadow-lg shadow-blue-900/50"
        >
          Create New Room
        </button>
        
        <div className="flex items-center my-6">
          <div className="flex-grow border-t border-white/10"></div>
          <span className="mx-4 text-sm font-medium text-gray-400 tracking-wider">OR JOIN</span>
          <div className="flex-grow border-t border-white/10"></div>
        </div>
        
        <div className="space-y-4">
          <input 
            type="text"
            placeholder="Enter Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="w-full bg-black/40 text-white border border-white/10 rounded-xl py-4 px-6 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-gray-500"
          />
          <button 
            onClick={handleJoin}
            className="w-full bg-white/10 hover:bg-white/20 font-semibold py-4 px-6 rounded-xl transition-all duration-300 backdrop-blur-md border border-white/5 transform hover:scale-[1.02] active:scale-95"
          >
            Join Room
          </button>
        </div>
      </div>
    </div>
  );
}
