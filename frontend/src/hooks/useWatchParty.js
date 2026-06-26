import { useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import * as mediasoupClient from 'mediasoup-client';

export function useWatchParty(roomId) {
  const [socket, setSocket] = useState(null);
  const [device, setDevice] = useState(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLooping, setIsLooping] = useState(false);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    let newSocket = null;
    let newDevice = null;
    
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const init = async () => {
      newSocket = io(API_URL);
      setSocket(newSocket);

      newSocket.on('connect', () => {
        if (newSocket) {
          joinRoom(newSocket);
        }
      });

      newSocket.on('mediaStarted', async ({ videoProducerId, audioProducerId }) => {
        setIsStarting(false);
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        if (newDevice && newSocket) {
          if (videoProducerId) consume(newSocket, newDevice, videoProducerId);
          if (audioProducerId) consume(newSocket, newDevice, audioProducerId);
        }
        setIsPlaying(true);
      });

      newSocket.on('progress', (msg) => {
        setDuration(msg.duration);
        if (!isDraggingRef.current) {
          setPosition(msg.position);
        }
      });

      newSocket.on('mediaEnded', () => {
        setPlaying(false);
        setIsPlaying(false);
        setPosition(0);
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
      });

      newSocket.on('mediaState', (msg) => {
        if (msg.state === 'paused') setIsPlaying(false);
        if (msg.state === 'playing') setIsPlaying(true);
        if (msg.state === 'loop') setIsLooping(msg.loop);
        if (msg.state === 'seeking' && !isDraggingRef.current) setPosition(msg.position);
      });
    };
    
    init();

    return () => {
      if (newSocket) newSocket.disconnect();
    };

    function joinRoom(sock) {
      sock.emit('createRoom', { roomId }, async () => {
        sock.emit('joinRoom', { roomId }, async (res) => {
          if (res.error) return console.error(res.error);
          newDevice = new mediasoupClient.Device();
          await newDevice.load({ routerRtpCapabilities: res.rtpCapabilities });
          setDevice(newDevice);
  
          sock.emit('getProducers', { roomId }, (prodRes) => {
            if (prodRes.producerIds && prodRes.producerIds.length > 0) {
              if (videoRef.current) videoRef.current.srcObject = null;
              prodRes.producerIds.forEach(id => consume(sock, newDevice, id));
              setPlaying(true);
              if (prodRes.state) {
                setIsPlaying(prodRes.state.playing);
                setIsLooping(prodRes.state.loop);
              }
            }
          });
        });
      });
    }
  
    function consume(sock, dev, producerId) {
      sock.emit('createWebRtcTransport', { roomId }, async (res) => {
        if (res.error) return console.error(res.error);
        const recvTransport = dev.createRecvTransport(res);
  
        recvTransport.on('connect', ({ dtlsParameters }, callback, errback) => {
          sock.emit('connectWebRtcTransport', { roomId, transportId: recvTransport.id, dtlsParameters }, (res2) => {
            if (res2.error) return errback(new Error(res2.error));
            callback();
          });
        });
  
        try {
          sock.emit('consume', { roomId, transportId: recvTransport.id, producerId, rtpCapabilities: dev.rtpCapabilities }, async (res3) => {
            if (res3.error) return console.error(res3.error);
            const newConsumer = await recvTransport.consume(res3);
            
            if (videoRef.current) {
              if (videoRef.current.srcObject) {
                videoRef.current.srcObject.addTrack(newConsumer.track);
              } else {
                const stream = new MediaStream([newConsumer.track]);
                videoRef.current.srcObject = stream;
              }
              videoRef.current.play().catch(e => console.error(e));
              setPlaying(true);
            }
          });
        } catch (err) {
          console.error(err);
        }
      });
    }
  }, [roomId]);

  const togglePlay = () => {
    if (!socket) return;
    if (isPlaying) {
      socket.emit('pauseMedia', { roomId });
    } else {
      socket.emit('playMediaState', { roomId });
    }
  };

  const handleSeekChange = (e) => {
    isDraggingRef.current = true;
    setPosition(parseFloat(e.target.value));
  };

  const handleSeekEnd = (e) => {
    if (!socket) return;
    const newPos = parseFloat(e.target.value);
    socket.emit('seekMedia', { roomId, position: newPos });
    setTimeout(() => { isDraggingRef.current = false; }, 500);
  };

  const toggleLoop = () => {
    if (!socket) return;
    const newLoop = !isLooping;
    setIsLooping(newLoop);
    socket.emit('setLoop', { roomId, loop: newLoop });
  };

  const handleUploadComplete = (uploadId) => {
    if (socket) {
      setIsStarting(true);
      socket.emit('playMedia', { roomId, uploadId }, (res) => {
        if (res.error) console.error(res.error);
      });
    }
  };

  return {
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
  };
}
