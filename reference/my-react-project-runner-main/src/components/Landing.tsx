import TraceMark from './TraceMark';

interface LandingProps {
  onSelect: (view: string) => void;
}

export default function Landing({ onSelect }: LandingProps) {
  return (
    <div className="landing fade-in" style={{ paddingTop: '1rem' }}>

      <div className="hero-area">
        <div className="hero-left">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-slash">//</span>
            <span>Parallax</span>
            <span style={{ color: 'hsl(0 0% 60%)' }}>·</span>
            <span className="hero-club-name">AWS CLOUD CLUB</span>
          </div>

          <h1 className="hero-title">
            Trace<br />It<span className="dot">.</span>
          </h1>

          <div className="hero-divider" />

          <div className="hero-bottom">
            <p className="hero-desc">
              A <b>three-phase visual intelligence</b> challenge.
              Observe a poster, recall every detail, decode what you saw.
            </p>
            <div className="hero-phases">
              {['Observe', 'Recall', 'Decode'].map((p, i) => (
                <div key={p} className="hero-phase-item">
                  <span className="hero-phase-num">0{i + 1}</span>
                  {p}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="hero-right">
          <TraceMark />
        </div>
      </div>

      <div className="cards-strip">
        <div className="cards-strip-header">
          <span className="cards-strip-label">Choose your role</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'hsl(0 0% 50%)', letterSpacing: '0.1em' }}>2026 — ROUND 01</span>
        </div>
        <div className="role-cards">
          {[
            { id: 'participant', num: '01', title: 'Participant', desc: 'Sign in to compete' },
            { id: 'organizer', num: '02', title: 'Organizer', desc: 'Control the event' },
            { id: 'leaderboard', num: '03', title: 'Leaderboard', desc: 'Big screen display' },
          ].map(r => (
            <button key={r.id} className="role-card" onClick={() => onSelect(r.id)}>
              <div className="rc-left">
                <span className="rc-num">{r.num}</span>
                <span className="rc-title">{r.title}</span>
                <span className="rc-desc">{r.desc}</span>
              </div>
              <div className="rc-arrow">↗</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
