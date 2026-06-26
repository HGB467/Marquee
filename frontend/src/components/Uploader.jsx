import { useState, useEffect } from 'react';
import * as tus from 'tus-js-client';

export default function Uploader({ socket, roomId, onUploadComplete }) {
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [upload, setUpload] = useState(null);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const newUpload = new tus.Upload(file, {
      endpoint: `${API_URL}/uploads/`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      metadata: {
        filename: file.name,
        filetype: file.type,
        roomId: roomId
      },
      onError: function (error) {
        console.error('Failed because: ' + error);
        setIsUploading(false);
      },
      onProgress: function (bytesUploaded, bytesTotal) {
        const percentage = ((bytesUploaded / bytesTotal) * 100).toFixed(2);
        setUploadProgress(parseFloat(percentage));
      },
      onSuccess: function () {
        setIsUploading(false);
        setUploadProgress(100);
      },
    });

    setUpload(newUpload);
    setIsUploading(true);
    newUpload.start();
  };

  const [processingProgress, setProcessingProgress] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!socket) return;
    
    const onStart = () => {
      setIsProcessing(true);
      setProcessingProgress(0);
    };
    const onProgress = ({ progress }) => {
      setProcessingProgress(progress);
    };
    const onComplete = ({ uploadId }) => {
      setIsProcessing(false);
      setProcessingProgress(null);
      setUpload(null);
      setUploadProgress(0);
      onUploadComplete(uploadId);
    };

    socket.on('processingStarted', onStart);
    socket.on('processingProgress', onProgress);
    socket.on('processingComplete', onComplete);

    return () => {
      socket.off('processingStarted', onStart);
      socket.off('processingProgress', onProgress);
      socket.off('processingComplete', onComplete);
    };
  }, [socket, onUploadComplete]);

  const toggleUpload = () => {
    if (!upload) return;
    if (isUploading) {
      upload.abort();
      setIsUploading(false);
    } else {
      upload.start();
      setIsUploading(true);
    }
  };

  return (
    <div className="bg-white/5 backdrop-blur-xl p-8 rounded-3xl border border-white/10 shadow-2xl">
      <h2 className="text-2xl font-bold mb-8 flex items-center gap-3 text-white">
        <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
        Upload Media
      </h2>
      
      <div className="space-y-6">
        <div className="relative group cursor-pointer">
          <input 
            type="file" 
            accept="video/*" 
            onChange={handleFileUpload}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
          <div className="bg-black/30 border-2 border-dashed border-white/20 group-hover:border-blue-500/50 rounded-2xl p-10 text-center transition-all duration-300 group-hover:bg-blue-500/5">
            <div className="bg-white/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
               <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
            </div>
            <p className="text-base text-gray-300 font-medium">Click or drag any video file here</p>
          </div>
        </div>

        {(upload || isProcessing) && (
          <div className="bg-black/30 rounded-2xl p-5 border border-white/5 shadow-inner">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm font-semibold text-gray-300">
                {isProcessing ? 'Processing Video...' : isUploading ? 'Uploading...' : uploadProgress === 100 ? 'Processing...' : 'Paused'}
              </span>
              {!isProcessing && (
                <button 
                  onClick={toggleUpload}
                  disabled={uploadProgress === 100}
                  className={`px-5 py-2 rounded-xl text-sm font-bold transition-all duration-300 shadow-lg ${
                    uploadProgress === 100 
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                      : isUploading 
                        ? 'bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 ring-1 ring-yellow-500/50' 
                        : 'bg-green-500/20 text-green-400 hover:bg-green-500/30 ring-1 ring-green-500/50'
                  }`}
                >
                  {uploadProgress === 100 ? 'Wait' : isUploading ? 'Pause' : 'Resume'}
                </button>
              )}
            </div>
            <div className="w-full bg-black/50 rounded-full h-3 overflow-hidden border border-white/5">
              <div 
                className={`h-full transition-all duration-300 ease-out ${isProcessing ? 'bg-gradient-to-r from-purple-500 to-pink-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]' : 'bg-gradient-to-r from-blue-500 to-purple-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]'}`}
                style={{ width: `${isProcessing ? processingProgress || 0 : uploadProgress}%` }}
              ></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
