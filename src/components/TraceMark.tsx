export default function TraceMark() {
  return (
    <div className="trace-mark-wrap">
      <svg className="trace-svg" viewBox="0 0 300 300" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Eye outline */}
        <path
          d="M30 150 Q150 50 270 150 Q150 250 30 150 Z"
          stroke="url(#eyeGrad)"
          strokeWidth="2"
          fill="none"
          opacity="0.6"
        />
        {/* Iris */}
        <circle cx="150" cy="150" r="45" stroke="url(#eyeGrad)" strokeWidth="1.5" fill="none" opacity="0.5" />
        {/* Pupil */}
        <circle cx="150" cy="150" r="20" fill="url(#eyeGrad)" opacity="0.25" />
        {/* Pupil dot */}
        <circle cx="150" cy="150" r="6" fill="url(#eyeGrad)" opacity="0.7">
          <animate attributeName="r" values="6;8;6" dur="3s" repeatCount="indefinite" />
        </circle>
        {/* Scanning line */}
        <line x1="30" y1="150" x2="270" y2="150" stroke="url(#eyeGrad)" strokeWidth="0.5" opacity="0.15" />
        {/* Scanning beam rotating */}
        <line x1="150" y1="105" x2="150" y2="195" stroke="url(#eyeGrad)" strokeWidth="0.8" opacity="0.3">
          <animateTransform attributeName="transform" type="rotate" from="0 150 150" to="360 150 150" dur="8s" repeatCount="indefinite" />
        </line>
        {/* Corner brackets - observe/trace theme */}
        <path d="M60 90 L60 70 L80 70" stroke="hsl(25 90% 55%)" strokeWidth="1.5" fill="none" opacity="0.4" />
        <path d="M240 90 L240 70 L220 70" stroke="hsl(270 70% 60%)" strokeWidth="1.5" fill="none" opacity="0.4" />
        <path d="M60 210 L60 230 L80 230" stroke="hsl(270 70% 60%)" strokeWidth="1.5" fill="none" opacity="0.4" />
        <path d="M240 210 L240 230 L220 230" stroke="hsl(25 90% 55%)" strokeWidth="1.5" fill="none" opacity="0.4" />
        {/* Small data dots around the eye */}
        {[0, 60, 120, 180, 240, 300].map((angle, i) => {
          const rad = (angle * Math.PI) / 180;
          const x = 150 + 70 * Math.cos(rad);
          const y = 150 + 35 * Math.sin(rad);
          return (
            <circle key={i} cx={x} cy={y} r="2" fill={i % 2 === 0 ? 'hsl(25 90% 55%)' : 'hsl(270 70% 60%)'} opacity="0.35">
              <animate attributeName="opacity" values="0.15;0.5;0.15" dur={`${2 + i * 0.5}s`} repeatCount="indefinite" />
            </circle>
          );
        })}
        {/* Text label */}
        <text x="150" y="280" textAnchor="middle" fill="hsl(0 0% 40%)" fontSize="8" letterSpacing="4" fontFamily="monospace" opacity="0.5">
          OBSERVE · RECALL · DECODE
        </text>
        <defs>
          <linearGradient id="eyeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(25 95% 55%)" />
            <stop offset="100%" stopColor="hsl(270 70% 60%)" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
