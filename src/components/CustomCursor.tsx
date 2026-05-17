import { useEffect, useRef } from 'react';

export default function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    const trail = trailRef.current;
    if (!cursor || !trail) return;

    let mx = 0, my = 0;
    let cx = 0, cy = 0;
    let tx = 0, ty = 0;

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };

    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'BUTTON' || target.tagName === 'A' || target.closest('button') || target.closest('a')) {
        cursor.classList.add('hovering');
        trail.classList.add('hovering');
      } else {
        cursor.classList.remove('hovering');
        trail.classList.remove('hovering');
      }
    };

    const animate = () => {
      cx += (mx - cx) * 0.22;
      cy += (my - cy) * 0.22;
      tx += (mx - tx) * 0.12;
      ty += (my - ty) * 0.12;

      cursor.style.left = cx + 'px';
      cursor.style.top = cy + 'px';
      trail.style.left = tx + 'px';
      trail.style.top = ty + 'px';

      requestAnimationFrame(animate);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseover', onOver);
    animate();

    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseover', onOver);
    };
  }, []);

  return (
    <>
      <div id="cursor" ref={cursorRef} />
      <div id="cursor-trail" ref={trailRef} />
    </>
  );
}
