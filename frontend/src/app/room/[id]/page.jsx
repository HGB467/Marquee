'use client';

import { use, useState, useEffect, useRef } from 'react';
import Header from '../../../components/Header';
import Uploader from '../../../components/Uploader';
import Player from '../../../components/Player';
import Avatar from '../../../components/Avatar';
import InviteModal from '../../../components/InviteModal';
import { useWatchParty } from '../../../hooks/useWatchParty';
import { useUser } from '../../../context/UserContext';

const REACTIONS = [
  { key: 'love', emoji: '❤️', label: 'Love' },
  { key: 'haha', emoji: '😂', label: 'Haha' },
  { key: 'whoa', emoji: '😲', label: 'Whoa' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
];

const EMOJI = Object.fromEntries(REACTIONS.map((r) => [r.key, r.emoji]));
const LABEL = Object.fromEntries(REACTIONS.map((r) => [r.key, r.label]));

export default function RoomPage({ params }) {
  const { id: roomId } = use(params);
  const { user } = useUser();

  const [activeTab, setActiveTab] = useState('Chat');
  const [messages, setMessages] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const chatEndRef = useRef(null);

  const {
    socket,
    videoRef,
    playing,
    isStarting,
    isPlaying,
    isLooping,
    position,
    duration,
    currentMediaId,
    members,
    isHost,
    roomName,
    hostUsername,
    mediaTitle,
    reactions,
    error,
    togglePlay,
    handleSeekChange,
    handleSeekEnd,
    seekTo,
    stopMedia,
    toggleLoop,
    handleUploadComplete,
    sendReaction,
  } = useWatchParty(roomId);

  useEffect(() => {
    if (!socket) return;

    const onChat = (msg) => setMessages((prev) => [...prev, msg]);
    const onReaction = ({ id, reaction, user: ru }) =>
      setMessages((prev) => [
        ...prev,
        {
          id: `rx-${id}`,
          system: true,
          text: `${EMOJI[reaction] || ''} ${ru?.username} reacted with ${LABEL[reaction] || reaction}`,
        },
      ]);

    socket.on('chatMessage', onChat);
    socket.on('roomReaction', onReaction);
    return () => {
      socket.off('chatMessage', onChat);
      socket.off('roomReaction', onReaction);
    };
  }, [socket]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    const input = e.target.elements.message;
    const text = input.value.trim();
    if (text && socket) {
      socket.emit('chatMessage', { roomId, message: text });
      input.value = '';
    }
  };

  return (
    <div className="h-screen bg-[#0e0e11] text-white flex flex-col font-sans overflow-hidden">
      <Header
        roomName={roomName}
        mediaTitle={mediaTitle}
        hostUsername={hostUsername}
        members={members}
        isLive={playing}
        onInvite={() => setShowInvite(true)}
      />

      <div className="flex-1 flex flex-col lg:flex-row w-full p-0 lg:p-4 gap-0 lg:gap-4 min-h-0">
        <div className="w-full lg:flex-[7] flex flex-col bg-[#141418] lg:rounded-2xl lg:border border-gray-800 overflow-hidden relative shadow-2xl shrink-0 lg:shrink aspect-video lg:aspect-auto">
          <div className="flex-1 relative bg-black flex items-center justify-center min-h-0">
            <Player
              videoRef={videoRef}
              playing={playing}
              isStarting={isStarting}
              isPlaying={isPlaying}
              isLooping={isLooping}
              position={position}
              duration={duration}
              isHost={isHost}
              onPlayToggle={togglePlay}
              onStopPlaying={stopMedia}
              onLoopToggle={toggleLoop}
              onSeekChange={handleSeekChange}
              onSeekEnd={handleSeekEnd}
              onSeekTo={seekTo}
            />

            <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="reaction-float absolute bottom-20 text-3xl"
                  style={{ left: `${10 + r.lane * 80}%` }}
                >
                  {EMOJI[r.reaction] || '⭐'}
                </div>
              ))}
            </div>

            {error && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-500/90 text-white text-xs font-medium px-4 py-2 rounded-lg z-40">
                {error}
              </div>
            )}
          </div>

          <div className="hidden lg:flex justify-between items-center p-4 bg-[#141418] border-t border-gray-800">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-sm font-semibold mr-2">React</span>
              {REACTIONS.map((rx) => (
                <button
                  key={rx.key}
                  onClick={() => sendReaction(rx.key)}
                  className="bg-[#1e1e24] hover:bg-gray-800 text-xs font-semibold py-2 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  {rx.emoji} {rx.label}
                </button>
              ))}
            </div>
            <div className="text-gray-500 text-sm font-medium">
              {hostUsername ? `Hosted by ${hostUsername}` : ''}
            </div>
          </div>
        </div>

        <div className="w-full flex-1 lg:flex-[3] lg:max-w-[460px] flex flex-col bg-[#141418] lg:rounded-2xl lg:border border-gray-800 overflow-hidden min-h-0">
          <div className="flex items-center gap-6 px-6 pt-4 border-b border-gray-800">
            {['Chat', 'Media', `People (${members.length})`].map((tab) => {
              const tabName = tab.split(' ')[0];
              const isActive = activeTab === tabName;
              return (
                <button
                  key={tabName}
                  onClick={() => setActiveTab(tabName)}
                  className={`pb-4 text-sm font-semibold transition-colors cursor-pointer relative ${isActive ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  {tab}
                  {isActive && <div className="absolute bottom-0 left-0 w-full h-[2px] bg-yellow-500" />}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-6 min-h-0">
            {activeTab === 'Chat' && (
              <div className="flex flex-col h-full">
                <div className="flex-1 overflow-y-auto space-y-5 pr-1">
                  {messages.length === 0 && (
                    <div className="text-center text-xs text-gray-600 font-medium my-4">
                      No messages yet. Say hi 👋
                    </div>
                  )}
                  {messages.map((msg) =>
                    msg.system ? (
                      <div key={msg.id} className="text-center text-xs text-gray-600 font-medium">
                        {msg.text}
                      </div>
                    ) : (
                      <div key={msg.id} className="flex gap-3">
                        <Avatar name={msg.user?.username} size="md" />
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gray-200">{msg.user?.username}</span>
                            {msg.user?.username === hostUsername && (
                              <span className="text-[9px] uppercase font-bold bg-yellow-500/20 text-yellow-500 px-1.5 py-0.5 rounded tracking-wider">
                                Host
                              </span>
                            )}
                          </div>
                          <span className="text-sm text-gray-300 mt-0.5 break-words">{msg.text}</span>
                        </div>
                      </div>
                    )
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="lg:hidden flex justify-between items-center gap-2 pt-3">
                  {REACTIONS.map((rx) => (
                    <button
                      key={rx.key}
                      onClick={() => sendReaction(rx.key)}
                      className="flex-1 bg-[#1e1e24] hover:bg-gray-800 text-center py-3 rounded-xl transition-colors cursor-pointer text-lg"
                    >
                      {rx.emoji}
                    </button>
                  ))}
                </div>

                <form onSubmit={sendMessage} className="relative mt-3">
                  <input
                    name="message"
                    type="text"
                    maxLength={500}
                    placeholder="Message the room"
                    autoComplete="off"
                    className="w-full bg-[#1e1e24] text-white border border-gray-800 rounded-xl py-4 pl-4 pr-16 focus:outline-none focus:border-gray-600 text-sm"
                  />
                  <button
                    type="submit"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-yellow-500 rounded-lg flex items-center justify-center text-black hover:bg-yellow-400 transition-colors cursor-pointer"
                    aria-label="Send"
                  >
                    <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                    </svg>
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'Media' && (
              <div className="h-full">
                <p className="text-xs text-gray-500 mb-6">
                  Only people in this room can see what you add.
                </p>
                <Uploader
                  socket={socket}
                  roomId={roomId}
                  isHost={isHost}
                  currentMediaId={currentMediaId}
                  onUploadComplete={handleUploadComplete}
                  onStopPlaying={stopMedia}
                />
              </div>
            )}

            {activeTab === 'People' && (
              <div className="space-y-3">
                {members.length === 0 && (
                  <p className="text-gray-500 text-sm">No one else is here yet.</p>
                )}
                {members.map((m) => (
                  <div key={m.id} className="flex items-center gap-3">
                    <Avatar name={m.username} size="md" />
                    <span className="text-sm font-medium text-gray-200">{m.username}</span>
                    {m.username === hostUsername && (
                      <span className="text-[10px] uppercase font-bold bg-yellow-500/20 text-yellow-500 px-2 py-0.5 rounded tracking-wider">
                        Host
                      </span>
                    )}
                    {user && m.id === user.id && (
                      <span className="text-[10px] text-gray-500">(you)</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showInvite && <InviteModal roomName={roomName} onClose={() => setShowInvite(false)} />}
    </div>
  );
}
