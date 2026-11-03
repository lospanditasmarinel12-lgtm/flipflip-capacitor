import * as React from 'react';

/**
 * Canvas stereo compositor.
 *
 * Draws a single live media element (`<img>` or `<video>`) into two eye
 * viewports (left/right halves of the screen). Because the media element is
 * created imperatively and can only live in one place in the DOM, we copy it
 * once per eye with `drawImage` — a single decode, perfectly in sync, and no
 * second playback pipeline.
 *
 *  - SBS source (`data-sbs="1"`): the source's left half fills the left eye and
 *    its right half fills the right eye (crops the side-by-side frame).
 *  - 2D source: the full frame is duplicated into both eyes.
 *
 * `isOverlay` draws transparently (no black background) so it can composite on
 * top of the main eye view at the overlay's own opacity.
 */
export default class StereoView extends React.Component {
  readonly props: {
    image: HTMLImageElement | HTMLVideoElement | HTMLIFrameElement,
    isOverlay?: boolean,
  };

  readonly leftRef: React.RefObject<HTMLCanvasElement> = React.createRef();
  readonly rightRef: React.RefObject<HTMLCanvasElement> = React.createRef();
  _raf: number = 0;
  _mounted = false;

  componentDidMount() {
    this._mounted = true;
    this._loop();
  }

  componentWillUnmount() {
    this._mounted = false;
    cancelAnimationFrame(this._raf);
  }

  _loop = () => {
    if (!this._mounted) return;
    this._draw();
    this._raf = requestAnimationFrame(this._loop);
  };

  /**
   * Animated GIFs are painted by the browser as visible CSS background layers
   * (see render()) because a GIF drawn from a hidden element to a canvas freezes
   * on a single frame. The canvas path is skipped entirely for GIFs.
   */
  _isGif(): boolean {
    const img: any = this.props.image;
    return !!img && img instanceof HTMLImageElement &&
      typeof img.src === 'string' && /\.gif(\?|#|$)/i.test(img.src);
  }

  _draw() {
    const img: any = this.props.image;
    if (!img || this._isGif()) return;
    const iw = img.videoWidth || img.naturalWidth || img.width || 0;
    const ih = img.videoHeight || img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;
    const sbs = typeof img.getAttribute === 'function' && img.getAttribute('data-sbs') === '1';
    this._drawEye(this.leftRef.current, img, iw, ih, sbs, 'left');
    this._drawEye(this.rightRef.current, img, iw, ih, sbs, 'right');
  }

  _drawEye(canvas: HTMLCanvasElement, img: any, iw: number, ih: number, sbs: boolean, eye: string) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || canvas.parentElement?.clientWidth || 1;
    const cssH = canvas.clientHeight || canvas.parentElement?.clientHeight || 1;
    const cw = Math.max(1, Math.round(cssW * dpr));
    const ch = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!this.props.isOverlay) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
    } else {
      ctx.clearRect(0, 0, cw, ch);
    }

    let sx = 0;
    let sw = iw;
    const sy = 0;
    const sh = ih;
    if (sbs) {
      sw = iw / 2;
      sx = eye === 'left' ? 0 : iw / 2;
    }

    // Cover-fit the (possibly half) source into this eye viewport.
    const scale = Math.max(cw / sw, ch / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    try {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    } catch (e) {
      // Cross-origin / not-yet-ready media — skip this frame.
    }
  }

  render() {
    const gif = this._isGif();
    const img: any = this.props.image;
    const sbs = gif && typeof img.getAttribute === 'function' && img.getAttribute('data-sbs') === '1';
    // Per-eye visible background layer so the browser keeps animating the GIF.
    const eyeStyle = (eye: 'left' | 'right'): React.CSSProperties => ({
      width: '50%',
      height: '100%',
      display: 'block',
      backgroundImage: `url("${img.src}")`,
      backgroundRepeat: 'no-repeat',
      backgroundSize: sbs ? '200% 100%' : 'cover',
      backgroundPosition: sbs ? (eye === 'left' ? 'left center' : 'right center') : 'center',
    });
    return (
      <div style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: this.props.isOverlay ? 5 : 3,
        display: 'flex',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}>
        {gif ? (
          <React.Fragment>
            <div style={eyeStyle('left')}/>
            <div style={eyeStyle('right')}/>
          </React.Fragment>
        ) : (
          <React.Fragment>
            <canvas ref={this.leftRef} style={{width: '50%', height: '100%', display: 'block'}}/>
            <canvas ref={this.rightRef} style={{width: '50%', height: '100%', display: 'block'}}/>
          </React.Fragment>
        )}
      </div>
    );
  }
}

(StereoView as any).displayName = "StereoView";
