'use client';

import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { useUser } from '../context/UserContext';

export default function AuthModal() {
  const { login } = useUser();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = username.trim();
    if (name.length < 2) {
      setError('Display name must be at least 2 characters');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/auth/join', {
        method: 'POST',
        body: JSON.stringify({ username: name, password }),
      });
      login(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#121214] font-sans px-4">
      <div className="max-w-[420px] w-full flex flex-col items-center">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
            <svg className="w-5 h-5 text-black" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <span className="text-2xl font-serif tracking-tight text-white">Marquee</span>
        </div>

        <div className="text-center mb-8">
          <h2 className="text-4xl font-serif text-white mb-4 leading-tight">
            Pick a name
            <br />
            to start watching
          </h2>
          <p className="text-gray-400 text-sm">
            Choose a display name and a password, and you are in.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full space-y-6">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-400 ml-1">Display name</label>
            <input
              type="text"
              placeholder="Aria"
              value={username}
              maxLength={32}
              autoFocus
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-[#1e1e24] text-white border border-gray-700 rounded-lg py-3 px-4 focus:outline-none focus:border-yellow-500 transition-colors placeholder:text-gray-600 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-gray-400 ml-1">Password</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#1e1e24] text-white border border-gray-700 rounded-lg py-3 px-4 focus:outline-none focus:border-yellow-500 transition-colors placeholder:text-gray-600 text-sm"
            />
          </div>

          {error && <p className="text-red-400 text-xs text-center">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#facc15] hover:bg-yellow-500 disabled:opacity-60 text-black font-semibold py-3 px-4 rounded-lg transition-colors cursor-pointer text-sm"
          >
            {loading ? 'Joining…' : 'Start watching'}
          </button>
        </form>
      </div>
    </div>
  );
}
