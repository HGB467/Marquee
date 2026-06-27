import { useEffect, useRef, useState, useCallback } from 'react';
import io from 'socket.io-client';
import * as mediasoupClient from 'mediasoup-client';
import { API_URL, apiFetch } from '../lib/api';

export function useWatchParty(roomId) {
  const [socket, setSocket] = useState(null);
  const videoRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLooping, setIsLooping] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentMediaId, setCurrentMediaId] = useState(null);

  const [members, setMembers] = useState([]);
  const [isHost, setIsHost] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [hostUsername, setHostUsername] = useState('');
  const [mediaTitle, setMediaTitle] = useState('');
  const [reactions, setReactions] = useState([]);
  const [error, setError] = useState(null);

  const isDraggingRef = useRef(false);
  const socketRef = useRef(null);
  const deviceRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const stripExt = (name) => (name || '').replace(/\.[^/.]+$/, '');

    apiFetch(`/api/rooms/${roomId}`)
      .then((data) => {
        if (cancelled) return;
        setRoomName(data.room.name);
        setHostUsername(data.room.hostUsername);
        setCurrentMediaId(data.room.currentMediaId || null);
        const current = data.media?.find((m) => m.uploadId === data.room.currentMediaId);
        if (current) setMediaTitle(stripExt(current.filename));
      })
      .catch((err) => {
        console.error('Failed to load room state:', err);
      });

    const newSocket = io(API_URL, { withCredentials: true });
    socketRef.current = newSocket;
    setSocket(newSocket);

    const consume = (producerId) => {
      const dev = deviceRef.current;
      if (!dev) return;
      newSocket.emit('createWebRtcTransport', { roomId }, async (res) => {
        if (res.error) {
          console.error('Failed to create WebRTC transport:', res.error);
          setError(res.error);
          return;
        }
        const recvTransport = dev.createRecvTransport(res);

        recvTransport.on('connect', ({ dtlsParameters }, callback, errback) => {
          newSocket.emit(
            'connectWebRtcTransport',
            { roomId, transportId: recvTransport.id, dtlsParameters },
            (res2) => {
              if (res2?.error) {
                console.error('Failed to connect WebRTC transport:', res2.error);
                errback(new Error(res2.error));
                return;
              }
              callback();
            }
          );
        });

        newSocket.emit(
          'consume',
          { roomId, transportId: recvTransport.id, producerId, rtpCapabilities: dev.rtpCapabilities },
          async (res3) => {
            if (res3.error) {
              console.error('Failed to consume media:', res3.error);
              setError(res3.error);
              return;
            }
            const consumer = await recvTransport.consume(res3);
            const video = videoRef.current;
            if (!video) return;
            if (video.srcObject) {
              video.srcObject.addTrack(consumer.track);
            } else {
              video.srcObject = new MediaStream([consumer.track]);
            }
            video.play().catch((err) => {
              console.error('Video playback failed:', err);
            });
            setPlaying(true);
          }
        );
      });
    };

    const consumeAll = (producerIds) => {
      if (videoRef.current) videoRef.current.srcObject = null;
      producerIds.forEach(consume);
    };

    newSocket.on('connect', () => {
      newSocket.emit('joinRoom', { roomId }, async (res) => {
        if (!res || res.error) {
          console.error('Failed to join room:', res?.error || 'No response');
          setError(res?.error || 'Failed to join room');
          return;
        }
        const device = new mediasoupClient.Device();
        await device.load({ routerRtpCapabilities: res.rtpCapabilities });
        deviceRef.current = device;

        setIsHost(Boolean(res.isHost));
        if (res.name) setRoomName(res.name);
        if (Array.isArray(res.members)) setMembers(res.members);
        if (res.state) {
          setIsPlaying(res.state.playing);
          setIsLooping(res.state.looping);
          setCurrentMediaId(res.state.currentMediaId || null);
          if (res.state.title) setMediaTitle(stripExt(res.state.title));
        }
        if (res.producerIds?.length) {
          consumeAll(res.producerIds);
          setPlaying(true);
        }
      });
    });

    newSocket.on('presence', ({ members: m }) => setMembers(m || []));

    newSocket.on('mediaStarted', ({ uploadId, videoProducerId, audioProducerId, title }) => {
      setIsStarting(false);
      if (title) setMediaTitle(stripExt(title));
      setCurrentMediaId(uploadId || null);
      const ids = [videoProducerId, audioProducerId].filter(Boolean);
      consumeAll(ids);
      setIsPlaying(true);
    });

    newSocket.on('progress', (msg) => {
      setDuration(msg.duration);
      if (!isDraggingRef.current) setPosition(msg.position);
    });

    newSocket.on('mediaEnded', () => {
      setPlaying(false);
      setIsPlaying(false);
      setIsStarting(false);
      setIsLooping(false);
      setPosition(0);
      setDuration(0);
      setCurrentMediaId(null);
      setMediaTitle('');
      if (videoRef.current) videoRef.current.srcObject = null;
    });

    newSocket.on('mediaState', (msg) => {
      if (msg.state === 'paused') setIsPlaying(false);
      if (msg.state === 'playing') setIsPlaying(true);
      if (msg.state === 'loop') setIsLooping(msg.loop);
      if (msg.state === 'seeking' && !isDraggingRef.current) setPosition(msg.position);
    });

    newSocket.on('roomReaction', ({ id, reaction, user }) => {
      const item = { id, reaction, username: user?.username, lane: Math.random() };
      setReactions((prev) => [...prev, item]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 4000);
    });

    return () => {
      cancelled = true;
      newSocket.disconnect();
      socketRef.current = null;
      deviceRef.current = null;
    };
  }, [roomId]);

  const togglePlay = useCallback(() => {
    const s = socketRef.current;
    if (!s) return;
    s.emit(isPlaying ? 'pauseMedia' : 'playMediaState', { roomId });
  }, [isPlaying, roomId]);

  const handleSeekChange = useCallback((e) => {
    isDraggingRef.current = true;
    setPosition(parseFloat(e.target.value));
  }, []);

  const handleSeekEnd = useCallback(
    (e) => {
      const s = socketRef.current;
      if (!s) return;
      s.emit('seekMedia', { roomId, position: parseFloat(e.target.value) });
      setTimeout(() => {
        isDraggingRef.current = false;
      }, 500);
    },
    [roomId]
  );

  const toggleLoop = useCallback(() => {
    const s = socketRef.current;
    if (!s) return;
    s.emit('setLoop', { roomId, loop: !isLooping });
  }, [isLooping, roomId]);

  const seekTo = useCallback(
    (seconds) => {
      const s = socketRef.current;
      if (!s) return;
      setPosition(seconds);
      s.emit('seekMedia', { roomId, position: seconds });
    },
    [roomId]
  );

  const stopMedia = useCallback(() => {
    const s = socketRef.current;
    if (!s) return;
    s.emit('stopMedia', { roomId }, (res) => {
      if (res?.error) {
        console.error('Failed to stop media:', res.error);
        setError(res.error);
      }
    });
  }, [roomId]);

  const handleUploadComplete = useCallback(
    (uploadId) => {
      const s = socketRef.current;
      if (!s) return;
      setIsStarting(true);
      s.emit('playMedia', { roomId, uploadId }, (res) => {
        if (res?.error) {
          console.error('Failed to play media:', res.error);
          setIsStarting(false);
          setError(res.error);
        }
      });
    },
    [roomId]
  );

  const sendReaction = useCallback(
    (reaction) => {
      socketRef.current?.emit('sendReaction', { roomId, reaction });
    },
    [roomId]
  );

  return {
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
  };
}
