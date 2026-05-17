import { motion } from "framer-motion";
import { ArrowRight, LockKeyhole, LogIn, Plus } from "lucide-react";
import TraceMark from "@/components/TraceMark";

interface LandingPageProps {
  hostEmail: string;
  hostPassword: string;
  joinCode: string;
  joinName: string;
  busy: boolean;
  errorMessage: string | null;
  onHostEmailChange: (value: string) => void;
  onHostPasswordChange: (value: string) => void;
  onJoinCodeChange: (value: string) => void;
  onJoinNameChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.12,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export default function LandingPage({
  hostEmail,
  hostPassword,
  joinCode,
  joinName,
  busy,
  errorMessage,
  onHostEmailChange,
  onHostPasswordChange,
  onJoinCodeChange,
  onJoinNameChange,
  onCreateRoom,
  onJoinRoom,
}: LandingPageProps) {
  return (
    <motion.div
      className="landing fade-in relative z-[2] min-h-screen"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      <div className="hero-area">
        <motion.div className="hero-left" variants={itemVariants}>
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-slash">//</span>
            <span>Parallax quiz rooms</span>
            <span style={{ color: "hsl(0 0% 60%)" }}>·</span>
            <span className="hero-club-name">PLAY TO WIN</span>
          </div>

          <h1 className="hero-title">
            Quiz
            <br />
            Arena<span className="dot">.</span>
          </h1>

          <div className="hero-divider" />

          <div className="hero-bottom">
            <p className="hero-desc">
              A cinematic <b>multiplayer quiz experience</b> for hosts and
              players. Create a protected room, bring everyone into the lobby,
              and run one polished round at a time.
            </p>
            <div className="hero-phases">
              {["Create", "Compete", "Crown"].map((phase, index) => (
                <div key={phase} className="hero-phase-item">
                  <span className="hero-phase-num">0{index + 1}</span>
                  {phase}
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div
          className="hero-right"
          variants={itemVariants}
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        >
          <TraceMark />
        </motion.div>
      </div>

      <div className="cards-strip">
        <motion.div
          className="cards-strip-header"
          variants={itemVariants}
        >
          <span className="cards-strip-label">Start a session</span>
          <span className="micro-copy">IMMERSIVE PARALLAX EXPERIENCE</span>
        </motion.div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <motion.div className="glass-panel p-6 md:p-8" variants={itemVariants}>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="t-label mb-2">01 Create Room</p>
                <h2 className="t-heading text-2xl text-black/90 md:text-3xl">
                  Host access
                </h2>
              </div>
              <div className="status-pill">HOST</div>
            </div>

            <div className="grid gap-5">
              <label className="form-field m-0">
                <span className="form-label">Email</span>
                <input
                  className="form-input"
                  type="email"
                  value={hostEmail}
                  maxLength={254}
                  placeholder="your@email.com"
                  onChange={(event) => onHostEmailChange(event.target.value)}
                />
              </label>

              <label className="form-field m-0">
                <span className="form-label">Password</span>
                <input
                  className="form-input"
                  type="password"
                  value={hostPassword}
                  maxLength={128}
                  placeholder="Enter a secure password"
                  onChange={(event) => onHostPasswordChange(event.target.value)}
                />
              </label>
            </div>

            <p className="form-hint mt-4">
              Use your email and password to create and manage quiz rooms.
            </p>

            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={onCreateRoom}
            >
              <LockKeyhole size={16} />
              Create Room
            </button>

            <div className="mt-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-black/40">
              <Plus size={16} />
              Email & password authentication
            </div>
          </motion.div>

          <motion.div className="glass-panel p-6 md:p-8" variants={itemVariants}>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="t-label mb-2">02 Join Room</p>
                <h2 className="t-heading text-2xl text-black/90 md:text-3xl">
                  Step into the lobby
                </h2>
              </div>
              <div className="status-pill">PLAYER</div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <label className="form-field m-0">
                <span className="form-label">Room code</span>
                <input
                  className="form-input"
                  value={joinCode}
                  maxLength={6}
                  placeholder="AB12CD"
                  onChange={(event) => onJoinCodeChange(event.target.value)}
                />
              </label>

              <label className="form-field m-0">
                <span className="form-label">Username</span>
                <input
                  className="form-input"
                  value={joinName}
                  maxLength={24}
                  placeholder="Your display name"
                  onChange={(event) => onJoinNameChange(event.target.value)}
                />
              </label>
            </div>

            {errorMessage ? (
              <p className="form-error mt-4">{errorMessage}</p>
            ) : (
              <p className="form-hint mt-4">
                Players stay in the lobby until the host launches the
                first round.
              </p>
            )}

            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={onJoinRoom}
            >
              <LogIn size={16} />
              Join Room
            </button>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
