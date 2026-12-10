import { useRef, useState } from 'react';
import { useMuseumStore } from '../../hooks/useMuseumStore';

/**
 * Virtual Joystick kiri bawah khusus perangkat sentuh / layar HP.
 * Area kanan layar dibiarkan terbuka agar pengguna bisa swipe menengok & tap langsung pada foto.
 */
export function MobileJoystick() {
  const setJoystickVector = useMuseumStore((s) => s.setJoystickVector);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = 40;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    // y negatif di layar berarti maju ke depan (+y vector)
    setJoystickVector(dx / maxRadius, -dy / maxRadius);
  };

  return (
    <div
      ref={baseRef}
      role="region"
      aria-label="Kontrol jalan sentuh"
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setActive(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!active) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        setActive(false);
        setKnobOffset({ x: 0, y: 0 });
        setJoystickVector(0, 0);
      }}
      onPointerCancel={() => {
        setActive(false);
        setKnobOffset({ x: 0, y: 0 });
        setJoystickVector(0, 0);
      }}
      className="fixed bottom-6 left-5 z-30 size-24 rounded-full border border-[#d4ab70]/45 bg-[#16120f]/60 backdrop-blur-md flex items-center justify-center touch-none select-none md:hidden"
    >
      <div className="size-10 rounded-full border border-[#d4ab70]/25 pointer-events-none" />
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className="absolute size-11 rounded-full bg-[#d4ab70]/85 border border-[#fff2dc]/60 shadow-lg pointer-events-none transition-transform duration-75"
      />
      <span className="absolute -top-5 text-[10px] tracking-wide uppercase text-[#dfd2be]/80 pointer-events-none">
        Jalan
      </span>
    </div>
  );
}
