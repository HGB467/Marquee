'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../lib/api';
import { useUser } from '../context/UserContext';
import Avatar from '../components/Avatar';

function NewRoomModal({ onClose, onCreate, creating }) {
  const [name, setName] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="w-full max-w-md bg-[#16161b] border border-gray-800 rounded-2xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">Name your room</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = name.trim();
            if (trimmed) onCreate(trimmed);
          }}
        >
          <input
            autoFocus
            value={name}
            maxLength={80}
            placeholder="Friday Movie Night"
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#1e1e24] text-white border border-gray-700 rounded-lg py-3 px-4 focus:outline-none focus:border-yellow-500 text-sm mb-4"
          />
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-semibold py-3 rounded-lg transition-colors cursor-pointer text-sm"
          >
            {creating ? 'Creating…' : 'Create room'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const { user, logout } = useUser();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const data = await apiFetch('/api/rooms');
      setRooms(data.rooms || []);
    } catch (err) {
      console.error('Failed to load rooms:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const handleCreate = async (name) => {
    setCreating(true);
    try {
      const data = await apiFetch('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      router.push(`/room/${data.room.roomId}`);
    } catch (err) {
      console.error('Failed to create room:', err);
      setCreating(false);
      setShowCreate(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121214] text-white p-6 lg:p-8 font-sans">
      <header className="flex justify-between items-center mb-16 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
            <svg className="w-5 h-5 text-black" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <span className="text-xl font-serif tracking-tight">Marquee</span>
        </div>

        {user && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-gray-300">{user.username}</span>
            <Avatar name={user.username} size="md" />
            <button
              onClick={logout}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors cursor-pointer ml-1"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="max-w-6xl mx-auto">
        <div className="flex justify-between items-end mb-12 gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl lg:text-4xl font-serif mb-3">Start a watch party</h1>
            <p className="text-gray-400 text-sm">
              Open a room first, then add your media once everyone is in.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-[#facc15] hover:bg-yellow-500 text-black font-semibold py-3 px-6 rounded-xl transition-colors cursor-pointer text-sm"
          >
            + New room
          </button>
        </div>

        <h2 className="text-xs font-bold text-gray-500 tracking-wider mb-6">YOUR ROOMS</h2>

        {loading ? (
          <p className="text-gray-500 text-sm">Loading rooms…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rooms.map((room) => (
              <button
                key={room.roomId}
                onClick={() => router.push(`/room/${room.roomId}`)}
                className="text-left bg-[#1e1e24] rounded-2xl p-6 cursor-pointer hover:bg-[#25252b] transition-colors border border-transparent hover:border-gray-700 flex flex-col justify-end min-h-[200px] relative overflow-hidden group"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-green-900/20 to-transparent pointer-events-none" />
                {room.live && (
                  <div className="absolute top-4 left-4 bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded">
                    LIVE
                  </div>
                )}

                <div className="relative z-10 w-full">
                  <h3 className="text-lg font-bold mb-1 truncate">{room.name}</h3>
                  <p className="text-sm text-gray-400 mb-4">
                    {room.isHost ? 'Hosted by you' : `Hosted by ${room.hostUsername}`}
                  </p>
                  <div className="flex justify-between items-center mt-auto">
                    {room.memberCount > 0 ? (
                      <div className="flex -space-x-2">
                        {room.members.slice(0, 3).map((m) => (
                          <Avatar
                            key={m.id}
                            name={m.username}
                            size="sm"
                            className="border border-[#1e1e24]"
                          />
                        ))}
                        {room.memberCount > 3 && (
                          <div className="w-6 h-6 rounded-full bg-[#2a2a31] border border-[#1e1e24] flex items-center justify-center text-[10px] text-gray-400">
                            +{room.memberCount - 3}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-600">Idle</span>
                    )}
                    <span className="text-yellow-500 text-sm font-semibold">
                      {room.live ? 'Rejoin' : 'Open'}
                    </span>
                  </div>
                </div>
              </button>
            ))}

            <button
              onClick={() => setShowCreate(true)}
              className="border-2 border-dashed border-gray-700 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 transition-colors min-h-[200px]"
            >
              <div className="w-10 h-10 bg-yellow-500 rounded-xl flex items-center justify-center text-black mb-3">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="text-sm font-semibold text-gray-300">New room</span>
            </button>
          </div>
        )}
      </main>

      {showCreate && (
        <NewRoomModal
          creating={creating}
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />
      )}
    </div>
  );
}
