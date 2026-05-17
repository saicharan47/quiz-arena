import { useEffect, useRef } from 'react';

export default function AmbientBackground() {
  const blobRef = useRef<HTMLDivElement>(null);
  const blob2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const blob = blobRef.current;
    const blob2 = blob2Ref.current;
    if (!blob || !blob2) return;

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let cx = mx, cy = my;
    let cx2 = mx, cy2 = my;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };

    function animate() {
      cx += (mx - cx) * 0.04;
      cy += (my - cy) * 0.04;
      // Purple blob follows with more delay for offset effect
      cx2 += (mx - cx2) * 0.025;
      cy2 += (my - cy2) * 0.025;

      blob!.style.transform = `translate(${cx - 350}px, ${cy - 350}px)`;
      blob2!.style.transform = `translate(${cx2 - 300}px, ${cy2 - 250}px)`;
      requestAnimationFrame(animate);
    }

    window.addEventListener('mousemove', onMove);
    animate();

    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div className="ambient">
      {/* Orange cursor blob */}
      <div ref={blobRef} className="ambient-blob ambient-blob-orange" />
      {/* Purple cursor blob - offset & delayed */}
      <div ref={blob2Ref} className="ambient-blob ambient-blob-purple" />
      {/* Static drift orbs */}
      <div className="ambient-orb ambient-orb-1" />
      <div className="ambient-orb ambient-orb-2" />
      <div className="ambient-orb ambient-orb-3" />
    </div>
  );
}
