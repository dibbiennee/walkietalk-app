'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3001';

export function useWalkieTalk() {
  const socketRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const sourceQueueRef = useRef([]);
  const isPlayingRef = useRef(false);
  const nextPlayTimeRef = useRef(0);

  const [status, setStatus] = useState('idle');      // idle | connected | tx | rx | busy
  const [channel, setChannelState] = useState('146.520');
  const [usersOnChannel, setUsersOnChannel] = useState(0);
  const [analyserNode, setAnalyserNode] = useState(null);

  function getAudioCtx() {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }

  function playBeep(freq, duration, vol = 0.25, delay = 0) {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = freq;
    osc.type = 'square';
    const t = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  // Playback sequenziale dei chunk ricevuti
  async function enqueueChunk(arrayBuffer) {
    const ctx = getAudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      const startAt = Math.max(now, nextPlayTimeRef.current);
      src.start(startAt);
      nextPlayTimeRef.current = startAt + decoded.duration;
    } catch {
      // chunk incompleto o corrotto, skip silenzioso
    }
  }

  useEffect(() => {
    const socket = io(SERVER_URL, {
      transports: ['websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('connected');
      socket.emit('join', { channel: '146.520' });
    });

    socket.on('joined', ({ users }) => {
      setUsersOnChannel(users);
    });

    socket.on('channel-users', (n) => setUsersOnChannel(n));

    socket.on('channel-busy', () => {
      setStatus('connected');
      // beep errore: canale occupato
      playBeep(400, 0.15, 0.2);
      setTimeout(() => playBeep(400, 0.15, 0.2), 200);
    });

    socket.on('tx-start', () => {
      setStatus('rx');
      nextPlayTimeRef.current = 0;
      playBeep(1100, 0.1, 0.18);
    });

    socket.on('audio-chunk', (chunk) => {
      // chunk arriva come ArrayBuffer
      if (chunk instanceof ArrayBuffer) {
        enqueueChunk(chunk);
      } else if (chunk?.buffer) {
        enqueueChunk(chunk.buffer);
      }
    });

    socket.on('tx-stop', () => {
      setStatus('connected');
      playBeep(900, 0.07, 0.15);
      setTimeout(() => playBeep(700, 0.09, 0.12), 80);
    });

    socket.on('disconnect', () => setStatus('idle'));
    socket.on('connect_error', () => setStatus('idle'));

    return () => {
      socket.disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const switchChannel = useCallback((newChannel) => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;
    setChannelState(newChannel);
    socket.emit('join', { channel: newChannel });
    playBeep(800, 0.06, 0.05);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startTx = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;
    if (status === 'tx' || status === 'rx') return;

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000,
        },
        video: false,
      });
    } catch {
      console.error('Microfono non autorizzato');
      return;
    }

    mediaStreamRef.current = stream;

    const ctx = getAudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    analyserRef.current = analyser;
    setAnalyserNode(analyser);

    playBeep(1200, 0.1, 0.22);
    setStatus('tx');
    socket.emit('ptt-start');

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    const recorder = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = async (e) => {
      if (e.data.size > 0 && socket.connected) {
        const ab = await e.data.arrayBuffer();
        socket.emit('audio-chunk', ab);
      }
    };

    recorder.start(100); // chunk ogni 100ms
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopTx = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;
    if (status !== 'tx') return;

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();

    const stream = mediaStreamRef.current;
    if (stream) stream.getTracks().forEach((t) => t.stop());

    analyserRef.current = null;
    setAnalyserNode(null);

    playBeep(900, 0.07, 0.18);
    setTimeout(() => playBeep(700, 0.09, 0.14), 80);

    setStatus('connected');
    socket.emit('ptt-stop');
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    status,           // 'idle' | 'connected' | 'tx' | 'rx' | 'busy'
    channel,
    usersOnChannel,
    analyserNode,     // AnalyserNode per waveform
    switchChannel,
    startTx,
    stopTx,
  };
}
