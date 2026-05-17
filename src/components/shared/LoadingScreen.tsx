import { motion } from "framer-motion";

interface LoadingScreenProps {
  title: string;
  subtitle: string;
}

export default function LoadingScreen({
  title,
  subtitle,
}: LoadingScreenProps) {
  return (
    <div className="relative z-[2] flex min-h-screen items-center justify-center px-6">
      <motion.div
        className="glass-panel max-w-xl space-y-6 px-8 py-10 text-center"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-black/10 bg-white/40">
          <motion.div
            className="h-10 w-10 rounded-full bg-[radial-gradient(circle,_rgba(255,130,37,0.9)_0%,_rgba(143,92,255,0.7)_70%,_transparent_100%)]"
            animate={{ scale: [0.9, 1.1, 0.9], rotate: [0, 180, 360] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <div className="space-y-3">
          <p className="t-label">Initializing</p>
          <h1 className="t-display text-4xl text-black/90 md:text-5xl">
            {title}
          </h1>
          <p className="mx-auto max-w-md text-sm text-black/55 md:text-base">
            {subtitle}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
