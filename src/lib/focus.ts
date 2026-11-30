import { useEffect, useRef } from 'react';

/**
 * When a phase change removes the focused control (Analyze, "Choose another file", "New
 * document", or the picker once a file is chosen), the browser drops focus to <body>. This moves
 * it to the new phase's main control, marked with `data-autofocus`, so keyboard and
 * screen-reader users keep their place. Panels that focus their own heading (result, error) win
 * because their effects run first. The initial page load is left alone.
 */
export function useRestoreLostFocus(phase: string): void {
  const previous = useRef(phase);
  useEffect(() => {
    if (previous.current === phase) return;
    previous.current = phase;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    document.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)')?.focus();
  }, [phase]);
}
