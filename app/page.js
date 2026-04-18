'use client';
import { useEffect, useCallback } from 'react';
import { useWalkieTalk } from '../hooks/useWalkieTalk';
import Waveform from '../components/Waveform';

const CHANNELS = [
  '146.520', '156.800', '462.550', '467.925', '446.000',
  '151.625', '154.600', '162.400', '155.340', '161.650',
];

const STATUS_LABEL = {
  idle:      'DISCONNESSO',
  connected: 'IN ASCOLTO',
  tx:        'TRASMETTENDO...',
  rx:        'RICEZIONE...',
  busy:      'CANALE OCCUPATO',
};

const STATUS_COLOR = {
  idle:      '#5a7a6a',
  connected: '#5a7a6a',
  tx:        '#00ff88',
  rx:        '#ffaa00',
  busy:      '#ff3344',
};

export default function WalkieTalkPage() {
  const { status, channel, usersOnChannel, analyserNode, switchChannel, startTx, stopTx } = useWalkieTalk();

  // Space bar
  useEffect(() => {
    const down = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); startTx(); } };
    const up   = (e) => { if (e.code === 'Space') stopTx(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [startTx, stopTx]);

  const handlePttDown = useCallback((e) => { e.preventDefault(); startTx(); }, [startTx]);
  const handlePttUp   = useCallback((e) => { e.preventDefault(); stopTx(); },  [stopTx]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Barlow:wght@300;400;500&display=swap');
        :root {
          --bg: #0a0e0d;
          --surface: #111815;
          --surface2: #1a2420;
          --border: #2a3d36;
          --green: #00ff88;
          --green-dim: #00aa55;
          --green-dark: #003d22;
          --amber: #ffaa00;
          --red: #ff3344;
          --text: #c8e8d8;
          --text-dim: #5a7a6a;
          --mono: 'Share Tech Mono', monospace;
          --sans: 'Barlow', sans-serif;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          background: var(--bg);
          color: var(--text);
          font-family: var(--sans);
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 20px;
          background-image:
            radial-gradient(ellipse 60% 40% at 50% 0%, rgba(0,255,136,0.04) 0%, transparent 70%),
            repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(0,255,136,0.015) 40px, rgba(0,255,136,0.015) 41px);
        }
        .header { width:100%; max-width:420px; display:flex; align-items:center; justify-content:space-between; padding:16px 0 24px; }
        .logo { font-family:var(--mono); font-size:18px; color:var(--green); letter-spacing:2px; }
        .logo span { color:var(--text-dim); }
        .device { width:100%; max-width:420px; background:var(--surface); border:1px solid var(--border); border-radius:20px; overflow:hidden; }
        .screen { background:#050a07; border-bottom:1px solid var(--border); padding:20px; position:relative; overflow:hidden; }
        .screen::before { content:''; position:absolute; inset:0; background:repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,255,136,0.02) 2px, rgba(0,255,136,0.02) 4px); pointer-events:none; }
        .screen-label { font-family:var(--mono); font-size:10px; color:var(--text-dim); letter-spacing:3px; margin-bottom:12px; }
        .freq-display { font-family:var(--mono); font-size:42px; color:var(--green); letter-spacing:4px; line-height:1; text-shadow:0 0 20px rgba(0,255,136,0.4); margin-bottom:6px; }
        .freq-unit { font-family:var(--mono); font-size:13px; color:var(--green-dim); letter-spacing:2px; }
        .status-row { display:flex; align-items:center; gap:12px; margin-top:16px; padding-top:14px; border-top:1px solid var(--border); }
        .status-dot { width:8px; height:8px; border-radius:50%; background:var(--text-dim); transition:all .1s; flex-shrink:0; }
        .status-text { font-family:var(--mono); font-size:12px; letter-spacing:1px; flex:1; }
        .users { font-family:var(--mono); font-size:11px; color:var(--text-dim); }
        .users span { color:var(--green-dim); }
        .controls { padding:20px; }
        .section-label { font-family:var(--mono); font-size:10px; color:var(--text-dim); letter-spacing:3px; margin-bottom:10px; }
        .freq-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:6px; margin-bottom:24px; }
        .freq-btn { background:var(--surface2); border:1px solid var(--border); border-radius:8px; color:var(--text-dim); font-family:var(--mono); font-size:12px; padding:10px 4px; cursor:pointer; transition:all .15s; text-align:center; }
        .freq-btn:hover { border-color:var(--green-dim); color:var(--green-dim); }
        .freq-btn.active { background:var(--green-dark); border-color:var(--green-dim); color:var(--green); }
        .ptt-wrap { display:flex; flex-direction:column; align-items:center; gap:14px; padding:4px 0; }
        .ptt-btn { width:120px; height:120px; border-radius:50%; background:var(--surface2); border:2px solid var(--border); cursor:pointer; display:flex; align-items:center; justify-content:center; flex-direction:column; gap:6px; transition:all .1s; user-select:none; -webkit-user-select:none; touch-action:none; position:relative; }
        .ptt-btn::before { content:''; position:absolute; inset:-6px; border-radius:50%; border:1px solid rgba(0,255,136,.1); }
        .ptt-btn:hover { border-color:var(--green-dim); }
        .ptt-btn.pressed { background:var(--green-dark); border-color:var(--green); box-shadow:0 0 30px rgba(0,255,136,.3); transform:scale(.96); }
        .ptt-icon { font-size:28px; pointer-events:none; }
        .ptt-label { font-family:var(--mono); font-size:10px; color:var(--text-dim); letter-spacing:2px; pointer-events:none; }
        .ptt-btn.pressed .ptt-label { color:var(--green); }
        .ptt-hint { font-family:var(--mono); font-size:10px; color:var(--text-dim); letter-spacing:1px; text-align:center; }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:.3} }
      `}</style>

      <div className="header">
        <div className="logo">WALKIE<span>//</span>TALK</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: status === 'connected' || status === 'tx' || status === 'rx' ? 'var(--green-dim)' : 'var(--text-dim)', letterSpacing: 2 }}>
          {status === 'idle' ? 'OFFLINE' : 'ONLINE'}
        </div>
      </div>

      <div className="device">
        <div className="screen">
          <div className="screen-label">frequenza attiva</div>
          <div className="freq-display">{channel}</div>
          <div className="freq-unit">MHz</div>

          <div style={{ marginTop: 14 }}>
            <Waveform analyserNode={analyserNode} active={status === 'tx'} />
          </div>

          <div className="status-row">
            <div
              className="status-dot"
              style={{
                background: STATUS_COLOR[status],
                boxShadow: status === 'tx' || status === 'rx' ? `0 0 8px ${STATUS_COLOR[status]}` : 'none',
                animation: status === 'tx' || status === 'rx' ? 'blink .8s infinite' : 'none',
              }}
            />
            <div className="status-text" style={{ color: STATUS_COLOR[status] }}>
              {STATUS_LABEL[status]}
            </div>
            <div className="users">ONLINE: <span>{usersOnChannel}</span></div>
          </div>
        </div>

        <div className="controls">
          <div className="section-label">canali</div>
          <div className="freq-grid">
            {CHANNELS.map((ch) => (
              <button
                key={ch}
                className={`freq-btn${channel === ch ? ' active' : ''}`}
                onClick={() => switchChannel(ch)}
              >
                {ch.slice(0, 6)}
              </button>
            ))}
          </div>

          <div className="ptt-wrap">
            <button
              className={`ptt-btn${status === 'tx' ? ' pressed' : ''}`}
              onMouseDown={handlePttDown}
              onMouseUp={handlePttUp}
              onMouseLeave={() => { if (status === 'tx') stopTx(); }}
              onTouchStart={handlePttDown}
              onTouchEnd={handlePttUp}
            >
              <span className="ptt-icon">🎙️</span>
              <span className="ptt-label">PTT</span>
            </button>
            <div className="ptt-hint">TIENI PREMUTO · SPACEBAR</div>
          </div>
        </div>
      </div>
    </>
  );
}
