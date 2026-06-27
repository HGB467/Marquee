'use client';

import { useState, useEffect, useCallback } from 'react';
import * as tus from 'tus-js-client';
import { API_URL, apiFetch } from '../lib/api';

export default function Uploader({
  socket,
  roomId,
  isHost,
  currentMediaId,
  onUploadComplete,
  onStopPlaying,
}) {
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [filename, setFilename] = useState('');
  const [uploadError, setUploadError] = useState(null);

  const [processingProgress, setProcessingProgress] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [roomMedia, setRoomMedia] = useState([]);

  const fetchMedia = useCallback(async () => {
    try {
      const data = await apiFetch(`/api/rooms/${roomId}`);
      setRoomMedia(data.media || []);
    } catch {}
  }, [roomId]);

  useEffect(() => {
    fetchMedia();
    const interval = setInterval(fetchMedia, 5000);
    return () => clearInterval(interval);
  }, [fetchMedia]);

  useEffect(() => {
    if (!socket) return;

    const onStart = () => {
      setIsProcessing(true);
      setProcessingProgress(0);
    };
    const onProgress = ({ progress }) => setProcessingProgress(progress);
    const refreshMedia = () => fetchMedia();
    const onComplete = () => {
      setIsProcessing(false);
      setProcessingProgress(null);
      setUploadProgress(0);
      setFilename('');
      fetchMedia();
    };
    const onProcessingError = () => {
      setIsProcessing(false);
      setProcessingProgress(null);
      setUploadError('Processing failed. Please try another file.');
    };

    socket.on('processingStarted', onStart);
    socket.on('processingProgress', onProgress);
    socket.on('processingComplete', onComplete);
    socket.on('processingError', onProcessingError);
    socket.on('mediaStarted', refreshMedia);
    socket.on('mediaEnded', refreshMedia);

    return () => {
      socket.off('processingStarted', onStart);
      socket.off('processingProgress', onProgress);
      socket.off('processingComplete', onComplete);
      socket.off('processingError', onProcessingError);
      socket.off('mediaStarted', refreshMedia);
      socket.off('mediaEnded', refreshMedia);
    };
  }, [socket, fetchMedia]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFilename(file.name);
    setUploadError(null);

    const upload = new tus.Upload(file, {
      endpoint: `${API_URL}/uploads/`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      metadata: { filename: file.name, filetype: file.type, roomId },
      onBeforeRequest: (req) => {
        const xhr = req.getUnderlyingObject?.();
        if (xhr) xhr.withCredentials = true;
      },
      onError: (error) => {
        console.error('Upload failed:', error);
        setIsUploading(false);
        setUploadError('Upload failed. Please try again.');
      },
      onProgress: (bytesUploaded, bytesTotal) => {
        setUploadProgress(parseFloat(((bytesUploaded / bytesTotal) * 100).toFixed(1)));
      },
      onSuccess: () => {
        setIsUploading(false);
        setUploadProgress(100);
      },
    });

    setIsUploading(true);
    upload.start();
    e.target.value = '';
  };

  const showActiveCard = isUploading || isProcessing;

  return (
    <div className="space-y-4">
      <div className="relative group cursor-pointer border border-dashed border-gray-700 hover:border-yellow-500/50 rounded-xl p-8 flex flex-col items-center justify-center transition-colors bg-[#141418]">
        <input
          type="file"
          accept="video/*"
          onChange={handleFileUpload}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        <div className="w-10 h-10 border border-gray-700 rounded flex items-center justify-center text-yellow-500 mb-4 bg-[#1e1e24] shadow-sm">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
        </div>
        <p className="text-sm text-gray-300 font-bold mb-1">Drag a video here</p>
        <p className="text-xs text-gray-500">
          or <span className="text-yellow-500">browse files</span>
        </p>
      </div>

      {uploadError && <p className="text-red-400 text-xs">{uploadError}</p>}

      {showActiveCard && (
        <div className="bg-[#1e1e24] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-4 mb-2">
            <div className="w-12 h-12 bg-[#25252b] rounded flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-bold text-gray-200 truncate">{filename || 'Media'}</h4>
              <p className="text-xs text-gray-500">
                {isProcessing
                  ? `Processing… ${Math.round(processingProgress || 0)}%`
                  : `Uploading… ${uploadProgress}%`}
              </p>
            </div>
          </div>
          <div className="w-full bg-[#141418] rounded-full h-1 mt-2">
            <div
              className="bg-yellow-500 h-1 rounded-full transition-all duration-300"
              style={{ width: `${isProcessing ? processingProgress || 0 : uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {roomMedia
        .filter((m) => m.status === 'processed')
        .map((media) => {
          const isCurrent = media.uploadId === currentMediaId;

          return (
            <div
              key={media.uploadId}
              className={`border rounded-xl p-4 flex items-center justify-between gap-3 group transition-colors ${
                isCurrent
                  ? 'bg-yellow-500/10 border-yellow-500/50'
                  : 'bg-[#1e1e24] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className={`w-12 h-12 rounded flex items-center justify-center flex-shrink-0 border ${
                    isCurrent
                      ? 'bg-yellow-500/15 border-yellow-500/30'
                      : 'bg-gradient-to-br from-green-900/50 to-blue-900/50 border-gray-800'
                  }`}
                >
                  <svg
                    className={`w-5 h-5 opacity-90 ${isCurrent ? 'text-yellow-400' : 'text-green-400'}`}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-gray-200 truncate">{media.filename}</h4>
                  <p className={`text-xs ${isCurrent ? 'text-yellow-400' : 'text-gray-500'}`}>
                    {isCurrent ? 'Now playing' : 'Ready to play'}
                  </p>
                </div>
              </div>
              {isHost ? (
                isCurrent ? (
                  <button
                    onClick={onStopPlaying}
                    className="bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-xs font-bold py-2 px-4 rounded transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M5 5h10v10H5z" />
                    </svg>
                    Stop
                  </button>
                ) : (
                  <button
                    onClick={() => onUploadComplete(media.uploadId)}
                    className="bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-bold py-2 px-4 rounded transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Play
                  </button>
                )
              ) : (
                <span className={`text-xs shrink-0 ${isCurrent ? 'text-yellow-400' : 'text-gray-600'}`}>
                  {isCurrent ? 'Playing now' : 'Host can play'}
                </span>
              )}
            </div>
          );
        })}
    </div>
  );
}
