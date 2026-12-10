import { useEffect, useRef } from 'react';

export interface KeyState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  lookUp: boolean;
  lookDown: boolean;
  lookLeft: boolean;
  lookRight: boolean;
}

const INITIAL_KEYS: KeyState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  lookUp: false,
  lookDown: false,
  lookLeft: false,
  lookRight: false,
};

/**
 * Kontrol museum untuk Laptop:
 * - W A S D + Shift: berjalan & lari pelan.
 * - Panah (↑ ↓ ← →): menggeser penglihatan / memutar kamera ke sekitar secara bersamaan.
 */
export function useKeyboardControls(enabled: boolean) {
  const keysRef = useRef<KeyState>({ ...INITIAL_KEYS });

  useEffect(() => {
    if (!enabled) {
      keysRef.current = { ...INITIAL_KEYS };
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;

      switch (e.code) {
        case 'KeyW':
          e.preventDefault();
          keysRef.current.forward = true;
          break;
        case 'KeyS':
          e.preventDefault();
          keysRef.current.backward = true;
          break;
        case 'KeyA':
          e.preventDefault();
          keysRef.current.left = true;
          break;
        case 'KeyD':
          e.preventDefault();
          keysRef.current.right = true;
          break;
        case 'ArrowUp':
          e.preventDefault();
          keysRef.current.lookUp = true;
          break;
        case 'ArrowDown':
          e.preventDefault();
          keysRef.current.lookDown = true;
          break;
        case 'ArrowLeft':
          e.preventDefault();
          keysRef.current.lookLeft = true;
          break;
        case 'ArrowRight':
          e.preventDefault();
          keysRef.current.lookRight = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keysRef.current.sprint = true;
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
          keysRef.current.forward = false;
          break;
        case 'KeyS':
          keysRef.current.backward = false;
          break;
        case 'KeyA':
          keysRef.current.left = false;
          break;
        case 'KeyD':
          keysRef.current.right = false;
          break;
        case 'ArrowUp':
          keysRef.current.lookUp = false;
          break;
        case 'ArrowDown':
          keysRef.current.lookDown = false;
          break;
        case 'ArrowLeft':
          keysRef.current.lookLeft = false;
          break;
        case 'ArrowRight':
          keysRef.current.lookRight = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keysRef.current.sprint = false;
          break;
      }
    };

    const onBlur = () => {
      keysRef.current = { ...INITIAL_KEYS };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);

  return keysRef;
}
