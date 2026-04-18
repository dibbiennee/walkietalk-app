'use client';
import { useEffect, useRef } from 'react';

export default function Waveform({ analyserNode, active }) {
  const rafRef = useRef(null);
  const barsRef = useRef([]);

  useEffect(() => {
    const bars = barsRef.current;
    if (!bars.length) return;

    if (!analyserNode || !active) {
      // Reset
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      bars.forEach((b) => {
        if (b) { b.style.height = '3px'; b.style.opacity = '0.2'; }
      });
      return;
    }

    const bufLen = analyserNode.frequencyBinCount;
    const data = new Uint8Array(bufLen);
    const step = Math.floor(bufLen / bars.length);

    function draw() {
      rafRef.current = requestAnimationFrame(draw);
      analyserNode.getByteFrequencyData(data);
      bars.forEach((b, i) => {
        if (!b) return;
        const val = data[i * step] || 0;
        const h = Math.max(3, (val / 255) * 38);
        b.style.height = `${h}px`;
        b.style.opacity = String(0.2 + (val / 255) * 0.8);
      });
    }
    draw();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [analyserNode, active]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '2px', height: '42px' }}>
      {Array.from({ length: 32 }).map((_, i) => (
        <div
          key={i}
          ref={(el) => { barsRef.current[i] = el; }}
          style={{
            flex: 1,
            height: '3px',
            background: 'var(--green)',
            borderRadius: '2px',
            opacity: 0.2,
            transition: 'height 0.04s',
          }}
        />
      ))}
    </div>
  );
}
