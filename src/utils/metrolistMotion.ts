/**
 * Metrolist Material 3 Expressive motion handler.
 * Provides tactile press scaling, elastic spring recovery, and radial ink ripple waves
 * for any button clicked across the application.
 */

let initialized = false;

export function initMetrolistButtonMotion(): () => void {
  if (typeof window === 'undefined' || initialized) {
    return () => {};
  }
  initialized = true;

  const handlePointerDown = (e: PointerEvent) => {
    // Exclude range inputs or non-interactive scrollbars
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') return;

    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      'button, [role="button"], .m3-btn'
    );
    if (!btn || btn.hasAttribute('disabled') || btn.getAttribute('aria-disabled') === 'true') {
      return;
    }

    // Measure button bounds to place centered or touch-based ripple
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const clickX = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const clickY = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    const x = clickX - rect.left - size / 2;
    const y = clickY - rect.top - size / 2;

    const ripple = document.createElement('span');
    ripple.className = 'm3-ink-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    btn.appendChild(ripple);
    window.setTimeout(() => {
      ripple.remove();
    }, 450);
  };

  document.addEventListener('pointerdown', handlePointerDown, { passive: true });
  return () => {
    document.removeEventListener('pointerdown', handlePointerDown);
    initialized = false;
  };
}
