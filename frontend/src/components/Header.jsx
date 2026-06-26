export default function Header({ roomId, isConnected }) {
  return (
    <header className="mb-10 flex flex-col md:flex-row md:justify-between md:items-center gap-4">
      <div>
        <h1 className="text-4xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500 tracking-tight">
          Watch Party
        </h1>
        <p className="text-gray-400 mt-2 font-medium">Room ID: <span className="text-white font-mono bg-white/10 px-2 py-0.5 rounded ml-1">{roomId}</span></p>
      </div>
      <div className="flex items-center gap-3 bg-white/5 px-5 py-2.5 rounded-full border border-white/10 backdrop-blur-xl shadow-lg">
        <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.6)] animate-pulse' : 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.6)]'}`}></div>
        <span className="text-sm font-semibold tracking-wide">{isConnected ? 'Connected' : 'Disconnected'}</span>
      </div>
    </header>
  );
}
