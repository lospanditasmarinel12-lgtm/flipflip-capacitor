/**
 * Caption viewport / orientation observable.
 *
 * Captions write their geometry imperatively (font size + absolute position),
 * so they must be told when the viewport changes (rotation, keyboard, split
 * view, VR toggle) in order to re-measure and re-clamp. Mirrors the event set
 * already used by services/viewport.ts, but as a subscribable source.
 */
export interface CaptionViewport {
  width: number;
  height: number;
}

export function getCaptionViewport(): CaptionViewport {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function subscribeCaptionViewport(fn: () => void): () => void {
  const handler = () => fn();
  window.addEventListener('resize', handler);
  window.addEventListener('orientationchange', handler);
  const vv: any = (window as any).visualViewport;
  if (vv) {
    vv.addEventListener('resize', handler);
    vv.addEventListener('scroll', handler);
  }
  return () => {
    window.removeEventListener('resize', handler);
    window.removeEventListener('orientationchange', handler);
    if (vv) {
      vv.removeEventListener('resize', handler);
      vv.removeEventListener('scroll', handler);
    }
  };
}
