import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Runs from 0 to 1, easing out, each time the screen comes into view or `key` changes.
 * Drives the count-up numbers and the drawing of charts.
 */
export function useEntrance(key: string | number, duration = 800) {
  const [progress, setProgress] = useState(0);

  useFocusEffect(
    useCallback(() => {
      void key; // a new value restarts the run
      const startedAt = Date.now();
      let frame = requestAnimationFrame(function tick() {
        const t = Math.min(1, (Date.now() - startedAt) / duration);
        setProgress(1 - (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(frame);
    }, [key, duration]),
  );

  return progress;
}
