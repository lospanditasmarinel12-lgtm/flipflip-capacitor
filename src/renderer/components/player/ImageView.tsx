import * as React from 'react';
import {animated} from "@react-spring/web";
import Timeout = NodeJS.Timeout;

import {getRandomColor, getRandomListItem} from "../../data/utils";
import {BT, HTF, IT, OT, SL, ST, TF, VTF} from "../../data/const";
import Config from "../../data/Config";
import Scene from "../../data/Scene";
import Audio from "../../data/Audio";
import Strobe from "./Strobe";
import wretch from "wretch";
import FadeInOut from "./FadeInOut";
import Panning from "./Panning";
import CrossFade from "./CrossFade";
import ZoomMove from "./ZoomMove";
import Slide from "./Slide";
import StrobeImage from "./StrobeImage";
import StereoView from "./StereoView";
import {vrState} from "../../services/vr";

export default class ImageView extends React.Component {
  readonly props: {
    image: HTMLImageElement | HTMLVideoElement | HTMLIFrameElement,
    fitParent: boolean,
    hasStarted: boolean,
    scene: Scene,
    config?: Config,
    currentAudio?: Audio,
    gridCoordinates?: Array<number>,
    timeToNextFrame?: number,
    toggleStrobe?: boolean,
    pictureGrid?: boolean,
    removeChild?: boolean,
    isOverlay?: boolean,
    className?: string,
    onLoaded?(): void,
    setSceneCopy?(children: React.ReactNode): void,
    setVideo?(video: HTMLVideoElement): void,
  };

  _parentHeight: number;
  _parentWidth: number;
  readonly backgroundRef: React.RefObject<HTMLDivElement> = React.createRef();
  readonly contentRef: React.RefObject<HTMLDivElement> = React.createRef();
  _image: HTMLImageElement | HTMLVideoElement | HTMLIFrameElement = null;
  _scale: number = null;
  _timeouts: Array<Timeout>;
  _applyRAF: number = 0;
  _applyGen: number = 0;
  _vrEnabled = false;
  _vrUnsub: () => void = null;

  componentDidMount() {
    this._timeouts = new Array<Timeout>();
    this._applyGen = 0;
    this._vrEnabled = vrState.enabled;
    this._vrUnsub = vrState.subscribe(this.onVrChange);
    this._zeroGridCanvases();
    this._applyImage();
    // Measure the real container size now that the ref is mounted so the first
    // pan frame uses actual dimensions instead of the window fallback.
    if (this.props.scene && this.props.scene.panning) {
      this.forceUpdate();
    }
  }

  onVrChange = () => {
    this._vrEnabled = vrState.enabled;
    this.forceUpdate();
  };

  _vrActive(): boolean {
    return this._vrEnabled
      && !this.props.pictureGrid
      && !this.props.gridCoordinates
      && !!this.props.image
      && !(this.props.image instanceof HTMLIFrameElement);
  }

  _zeroGridCanvases() {
    if (!this.props.gridCoordinates) return;
    const canvasClasses = ['canvas', 'canvas-bg'];
    for (const cls of canvasClasses) {
      const canvases = document.getElementsByClassName(cls + '-' + this.props.gridCoordinates[0] + '-' + this.props.gridCoordinates[1]);
      for (let i = 0; i < canvases.length; i++) {
        const c = canvases[i] as HTMLCanvasElement;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, c.width, c.height);
        }
        c.width = 0;
        c.height = 0;
      }
    }
  }

  _releaseGridCanvases() {
    if (!this.props.gridCoordinates) return;
    const canvasClasses = ['canvas', 'canvas-bg', 'copy', 'copy-bg'];
    for (const cls of canvasClasses) {
      const canvases = document.getElementsByClassName(cls + '-' + this.props.gridCoordinates[0] + '-' + this.props.gridCoordinates[1]);
      for (let i = 0; i < canvases.length; i++) {
        const c = canvases[i] as HTMLCanvasElement;
        try { c.width = 0; c.height = 0; } catch (e) {}
        if (c.parentElement) {
          try { c.parentElement.removeChild(c); } catch (e) {}
        }
      }
    }
    const gridKey = this.props.gridCoordinates[0] + '-' + this.props.gridCoordinates[1];
    const clones = document.querySelectorAll(`[data-grid-clone="${gridKey}"]`);
    clones.forEach(el => { try { el.remove(); } catch (e) {} });
  }

  _getOrCreateCanvas(className: string, width: number, height: number): HTMLCanvasElement {
    const existing = document.getElementsByClassName(className);
    if (existing.length > 0) {
      const canvas = existing[0] as HTMLCanvasElement;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }
    const canvas = document.createElement('canvas');
    canvas.className = className;
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  /**
   * Append a canvas copy of the current media into a grid cell. Using a canvas
   * (vs cloneNode) avoids re-decoding the image/video per mirrored cell, keeping
   * grid playback from multiplying decoded media + GPU textures by the cell
   * count.
   */
  _appendGridCanvas(el: HTMLElement, type: string, img: any, scale: number) {
    if (!this.props.pictureGrid) {
      // Single (non-grid) display: just attach the media element.
      if (el) el.appendChild(img);
      return;
    }
    // Only grid-mirror cells (which share the SAME live media element across
    // many cells) use a canvas copy. The filmstrip (PictureGrid) has one
    // distinct element per cell, so a light clone is fine there and avoids the
    // shared-canvas collision.
    if (!this.props.gridCoordinates) {
      const clone = img.cloneNode() as HTMLElement;
      if (el) el.appendChild(clone);
      return;
    }
    const key = this.props.gridCoordinates[0] + '-' + this.props.gridCoordinates[1];
    if (img instanceof HTMLVideoElement) {
      const cn = "canvas-" + key;
      const canvas = this._getOrCreateCanvas(cn, Math.max(1, img.videoWidth * scale), Math.max(1, img.videoHeight * scale));
      canvas.style.marginTop = img.style.marginTop;
      canvas.style.marginLeft = img.style.marginLeft;
      canvas.style.transform = img.style.transform;
      canvas.style.transformOrigin = img.style.transformOrigin;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (el) el.appendChild(canvas);
    } else {
      const cn = "canvas-" + key;
      const canvas = this._getOrCreateCanvas(cn, Math.max(1, img.width * scale), Math.max(1, img.height * scale));
      canvas.style.marginTop = img.style.marginTop;
      canvas.style.marginLeft = img.style.marginLeft;
      canvas.style.transform = img.style.transform;
      canvas.style.transformOrigin = img.style.transformOrigin;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (el) el.appendChild(canvas);
    }
  }

  componentDidUpdate(props: any) {
    let forceBG = false;
    if (!this.props.pictureGrid && this.props.scene.backgroundType !== props.scene.backgroundType) {
      if (this.props.scene.backgroundType === BT.blur) {
        forceBG = true;
      } else if (props.scene.backgroundType === BT.blur && this.backgroundRef.current?.firstChild) {
        this.backgroundRef.current?.removeChild(this.backgroundRef.current.firstChild);
      }
    }
    cancelAnimationFrame(this._applyRAF);
    if (!props.image && this.props.image) {
      this._applyImage(forceBG);
    } else if (props.image !== this.props.image || forceBG) {
      this._applyRAF = requestAnimationFrame(() => this._applyImage(forceBG));
    } else {
      this._applyImage(forceBG);
    }
    if (!props.hasStarted && this.props.hasStarted) {
      const el = this.contentRef.current;
      if (el && el.firstChild && el.firstChild instanceof HTMLVideoElement) {
        const volume = el.firstChild.hasAttribute("volume") ? parseInt(el.firstChild.getAttribute("volume")) : this.props.scene.videoVolume;
        el.firstChild.volume = volume / 100;
      }
    }
  }

  componentWillUnmount() {
    cancelAnimationFrame(this._applyRAF);
    if (this._vrUnsub) { this._vrUnsub(); this._vrUnsub = null; }
    this.clearTimeouts();
    this._timeouts = null;
    this._releaseGridCanvases();
  }

  clearTimeouts() {
    for (let timeout of this._timeouts) {
      clearTimeout(timeout);
    }
    this._timeouts.length = 0;
  }

  _applyImage(forceBG = false) {
    const el = this.contentRef.current;
    const bg = this.backgroundRef.current;
    const img = this.props.image;
    if (!el || !img) return;

    const _timedPlay = (v: HTMLVideoElement) => {
      const adv = (v as any).__ff_advanceAt;
      const ready = (v as any).__ff_readyAt;
      if (typeof adv === 'number' && typeof ready === 'number') {
        const playStart = performance.now();
        const p = v.play();
        if (p && p.then) {
          p.then(() => {
            const playEnd = performance.now();
            console.log(
              '[VideoTransition]',
              `seq=${(v as any).__ff_seq || '?'}`,
              `readyAt=${Math.round(ready)}`, `advanceAt=${Math.round(adv)}`,
              `ready→advance=${Math.round(adv - ready)}`,
              `advance→play=${Math.round(playStart - adv)}`,
              `play=${Math.round(playEnd - playStart)}`
            );
          }).catch(() => {});
          return;
        }
      }
      v.play().catch(() => {});
    };

    const firstChild = el.firstChild as HTMLImageElement | HTMLVideoElement | HTMLIFrameElement;
    if (!forceBG && firstChild && firstChild.src == img.src &&
      firstChild.getAttribute("start") == img.getAttribute("start") &&
      firstChild.getAttribute("end") == img.getAttribute("end")) {
      // Same image still on screen — leave any running loops alone.
      return;
    }

    // A different image (or forced bg) is being applied: invalidate any loops
    // from the previous image so stale videos/canvases can't keep running (and
    // holding their decoded frames / GPU textures) forever.
    this._applyGen++;
    this.clearTimeouts();

    if (!forceBG && img instanceof HTMLVideoElement && img.hasAttribute("subtitles")) {
      try {
        let subURL = img.getAttribute("subtitles");
        wretch(subURL)
          .get()
          .blob((blob) => {
            let track: any = document.createElement("track");
            track.kind = "captions";
            track.label = "English";
            track.srclang = "en";
            track.src = URL.createObjectURL(blob);
            if (img.textTracks.length == 0) {
              img.append(track);
            } else {
              img.textTracks[0] = track;
            }
            track.mode = "showing";
            img.textTracks[0].mode = "showing";
          });
      } catch (e) {
        console.error(e);
      }
    }

    const currentGen = this._applyGen;
    const isStale = () => this._applyGen !== currentGen || this._timeouts == null;
    const _el = el;

    const videoLoop = (v: any) => {
      if (!_el || !_el.parentElement || parseFloat(_el.parentElement.style.opacity) == 0.99 || v.paused || this._timeouts == null) return;
      if (isStale()) return;
      if (v.ended) {
        v.onended(null);
        return;
      }
      let crossFadeAudio = !this.props.pictureGrid && this.props.scene.crossFadeAudio;
      if (!this.props.pictureGrid && this.props.hasStarted && this.props.scene.crossFade && crossFadeAudio && v instanceof HTMLVideoElement) {
        const volume = v.hasAttribute("volume") ? parseInt(v.getAttribute("volume")) : this.props.scene.videoVolume;
        const parentVolume = parseFloat(_el.parentElement.parentElement.getAttribute("volume"));
        if (!isNaN(parentVolume)) {
          v.volume = (volume / 100) * parentVolume;
        }
      }
      if (v.hasAttribute("start") && v.hasAttribute("end")) {
        const start = v.getAttribute("start");
        const end = v.getAttribute("end");
        if (v.currentTime > end) {
          v.onended(null);
          v.currentTime = start;
        }
      }
      this._timeouts.push(setTimeout(videoLoop, 100, v));
    };

    const drawLoop = (v: any, c: CanvasRenderingContext2D, w: number, h: number) => {
      if (!_el || !_el.parentElement || parseFloat(_el.parentElement.style.opacity) == 0.99 || this._timeouts == null) return;
      if (isStale()) return;
      c.drawImage(v, 0, 0, w, h);
      this._timeouts.push(setTimeout(drawLoop, 20, v, c, w, h));
    };

    const extraDrawLoop = (v: any, w: number, h: number) => {
      if (!_el || !_el.parentElement || parseFloat(_el.parentElement.style.opacity) == 0.99 || v.ended || v.paused || this._timeouts == null) return;
      if (isStale()) return;
      for (let canvas of document.getElementsByClassName("canvas-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
        const context = (canvas as HTMLCanvasElement).getContext('2d');
        context.drawImage(v, 0, 0, w, h);
      }
      this._timeouts.push(setTimeout(extraDrawLoop, 20, v, w, h));
    };

    const extraBGDrawLoop = (v: any, w: number, h: number) => {
      if (!_el || !_el.parentElement || parseFloat(_el.parentElement.style.opacity) == 0.99 || this._timeouts == null) return;
      if (isStale()) return;
      for (let canvas of document.getElementsByClassName("canvas-bg-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
        const context = (canvas as HTMLCanvasElement).getContext('2d');
        context.drawImage(v, 0, 0, w, h);
      }
      this._timeouts.push(setTimeout(extraBGDrawLoop, 20, v, w, h));
    };

    let parentWidth = el.offsetWidth;
    let parentHeight = el.offsetHeight;
    if (this.props.fitParent) {
      parentWidth = el.parentElement.offsetWidth;
      parentHeight = el.parentElement.offsetHeight;
    }
    if (parentWidth == 0 || parentHeight == 0) {
      parentWidth = window.innerWidth;
      parentHeight = window.innerHeight;
    }
    if (parentHeight != this._parentHeight || parentWidth != this._parentWidth) {
      this._parentHeight = parentHeight;
      this._parentWidth = parentWidth;
    }
    let parentAspect = parentWidth / parentHeight;
    let imgWidth: number;
    let imgHeight: number;
    let scale = 1;
    let bgscale = 1;
    let type = null;
    if (img instanceof HTMLImageElement) {
      imgWidth = img.width;
      imgHeight = img.height;
    } else if (img instanceof HTMLVideoElement) {
      type = ST.video;
      imgWidth = img.videoWidth;
      imgHeight = img.videoHeight;
      if (img.paused) _timedPlay(img)
    } else if (img instanceof HTMLIFrameElement) {
      type = ST.nimja;
    }
    if (type != ST.nimja && (!imgWidth || !imgHeight)) return;
    let imgAspect = imgWidth / imgHeight;

    const rotate = !this.props.pictureGrid &&
      ((type == ST.video &&
        ((this.props.scene.videoOrientation == OT.forceLandscape && imgWidth < imgHeight) ||
          (this.props.scene.videoOrientation == OT.forcePortrait && imgWidth > imgHeight))) ||
        (type == null &&
          ((this.props.scene.imageOrientation == OT.forceLandscape && imgWidth < imgHeight) ||
            (this.props.scene.imageOrientation == OT.forcePortrait && imgWidth > imgHeight))));

    const blur = !this.props.pictureGrid && this.props.scene.backgroundType == BT.blur && type != ST.nimja;
    let bgImg: any;
    if (blur) {
      if (img.src.endsWith(".gif")) {
        bgImg = img.cloneNode();
      } else {
        bgImg = document.createElement('canvas');

        const context = bgImg.getContext('2d');
        bgImg.width = parentWidth;
        bgImg.height = parentHeight;

        if (type == null) {
          context.drawImage(img, 0, 0, parentWidth, parentHeight);
        } else if (type == ST.video) {
          if (forceBG) {
            drawLoop(img, context, parentWidth, parentHeight);
            if (this.props.gridCoordinates) {
              extraDrawLoop(img, imgWidth * scale, imgHeight * scale);
              extraBGDrawLoop(img, parentWidth, parentHeight);
            }
          } else {
            img.onplay = () => {
              videoLoop(img);
              if (this.props.gridCoordinates) {
                extraDrawLoop(img, imgWidth * scale, imgHeight * scale);
              }
            };
            drawLoop(img, context, parentWidth, parentHeight);
            if (this.props.gridCoordinates) {
              extraBGDrawLoop(img, parentWidth, parentHeight);
            }
          }
        }
      }

      if (rotate) {
        bgImg.style.transform = "rotate(270deg)";
        if (imgAspect > parentAspect) {
          if (imgWidth > imgHeight) {
            bgscale = (parentHeight + (0.04 * parentHeight)) / imgHeight;
            bgImg.style.width = (imgWidth * bgscale) + 'px';
            bgImg.style.height = parentWidth + "px";
            bgImg.style.marginTop = ((parentHeight - parentWidth) / 2) + "px";
            bgImg.style.marginLeft = ((parentWidth - (imgWidth * bgscale)) / 2) + "px";
          } else {
            bgscale = (parentWidth + (0.04 * parentWidth)) / imgWidth;
            bgImg.style.width = parentHeight + "px";
            bgImg.style.height = (imgHeight * bgscale) + 'px';
            bgImg.style.marginTop = ((parentHeight - (imgHeight * bgscale)) / 2) + "px";
            bgImg.style.marinLeft = ((parentWidth - parentHeight) / 2) + "px";
          }
        } else {
          if (imgWidth > imgHeight) {
            bgscale = (parentHeight + (0.04 * parentHeight)) / imgHeight;
            bgImg.style.width = (imgWidth * bgscale) + 'px';
            bgImg.style.height = parentWidth + "px";
            bgImg.style.marginTop = ((parentHeight - parentWidth) / 2) + "px";
            bgImg.style.marginLeft = ((parentWidth - (imgWidth * bgscale)) / 2) + "px";
          } else {
            bgscale = (parentWidth + (0.04 * parentWidth)) / imgWidth;
            bgImg.style.width = parentHeight + "px";
            bgImg.style.height = (imgHeight * bgscale) + 'px';
            bgImg.style.marginTop = (parentHeight / 2 - imgHeight * bgscale / 2) + 'px';
            bgImg.style.marginLeft = ((parentWidth - parentHeight) / 2) + "px";
          }
        }

      } else {
        if (imgAspect < parentAspect) {
          bgscale = (parentWidth + (0.04 * parentWidth)) / imgWidth;
          bgImg.style.width = '100%';
          bgImg.style.height = (imgHeight * bgscale) + 'px';
          bgImg.style.marginTop = (parentHeight / 2 - imgHeight * bgscale / 2) + 'px';
          bgImg.style.marginLeft = '0';
        } else {
          bgscale = (parentHeight + (0.04 * parentHeight)) / imgHeight;
          bgImg.style.width = (imgWidth * bgscale) + 'px';
          bgImg.style.height = '100%';
          bgImg.style.marginTop = '0';
          bgImg.style.marginLeft = (parentWidth / 2 - imgWidth * bgscale / 2) + 'px';
        }
      }
    }

    if (!forceBG && img instanceof HTMLVideoElement) {
      if (!this.props.pictureGrid && this.props.hasStarted) {
        const volume = img.hasAttribute("volume") ? parseInt(img.getAttribute("volume")) : this.props.scene.videoVolume;
        img.volume = volume / 100;
      } else {
        img.volume = 0;
      }
      img.playbackRate = img.hasAttribute("speed") ? parseInt(img.getAttribute("speed")) / 10 : 1;
      if (!blur) {
        img.onplay = () => {
          videoLoop(img)
          if (this.props.gridCoordinates) {
            extraDrawLoop(img, imgWidth * scale, imgHeight * scale);
          }
        }
      }
      if (img.paused) {
        _timedPlay(img);
      }
    }

    if (!this.props.pictureGrid && type != ST.nimja) {
      switch (this.props.scene.imageType) {
        case (IT.fitBestClip):
          if (rotate) {
            imgAspect = imgHeight / imgWidth;
            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "top right";
            if (imgAspect < parentAspect) {
              scale = parentWidth / imgHeight;
              img.style.height = parentWidth.toString() + "px";
              img.style.marginLeft = '-' + imgWidth * scale + 'px';
              img.style.marginTop = (parentHeight / 2 - imgWidth * scale / 2) + 'px';
            } else {
              scale = parentHeight / imgWidth;
              img.style.width = parentHeight.toString() + "px";
              img.style.marginLeft = (-parentHeight + (parentWidth / 2 - imgHeight * scale / 2)) + 'px';
            }
          } else {
            if (imgAspect > parentAspect) {
              scale = parentHeight / imgHeight;
              img.style.width = 'auto';
              img.style.height = '100%';
              img.style.marginTop = '0';
              img.style.marginLeft = (parentWidth / 2 - imgWidth * scale / 2) + 'px';
            } else {
              scale = parentWidth / imgWidth;
              img.style.width = '100%';
              img.style.height = 'auto';
              img.style.marginTop = (parentHeight / 2 - imgHeight * scale / 2) + 'px';
              img.style.marginLeft = '0';
            }
          }
          break;
        case (IT.centerNoClip):
          if (rotate) {
            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "center";
          }
          const cTop = parentHeight - imgHeight;
          const cLeft = parentWidth - imgWidth;
          if (cTop >= 0 && cLeft >= 0) {
            img.style.marginTop = cTop / 2 + 'px';
            img.style.marginLeft = cLeft / 2 + 'px';
            break;
          }
        default:
        case (IT.fitBestNoClip):
          if (rotate) {
            imgAspect = imgHeight / imgWidth;
            if (imgAspect < parentAspect) {
              scale = parentHeight / imgWidth;
              img.style.width = parentHeight.toString() + "px";
              img.style.marginLeft = (-parentHeight + (parentWidth / 2 - imgHeight * scale / 2)) + 'px';

              img.style.transform = "rotate(270deg)";
              img.style.transformOrigin = "top right";
            } else {
              scale = parentWidth / imgHeight;
              img.style.height = parentWidth.toString() + "px";
              img.style.marginLeft = '-' + imgWidth * scale + 'px';
              img.style.marginTop = (parentHeight / 2 - imgWidth * scale / 2) + 'px';

              img.style.transform = "rotate(270deg)";
              img.style.transformOrigin = "top right";
            }
          } else {
            if (imgAspect < parentAspect) {
              scale = parentHeight / imgHeight;
              img.style.width = 'auto';
              img.style.height = '100%';
              img.style.marginTop = '0';
              img.style.marginLeft = (parentWidth / 2 - imgWidth * scale / 2) + 'px';
            } else {
              scale = parentWidth / imgWidth;
              img.style.width = '100%';
              img.style.height = 'auto';
              img.style.marginTop = (parentHeight / 2 - imgHeight * scale / 2) + 'px';
              img.style.marginLeft = '0';
            }
          }
          break;
        case (IT.stretch):
          if (rotate) {
            scale = parentWidth / imgHeight;
            img.style.height = parentWidth.toString() + "px";
            img.style.marginLeft = '-' + imgWidth * scale + 'px';
            img.style.marginTop = (parentHeight / 2 - imgWidth * scale / 2) + 'px';

            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "top right";
          } else {
            img.style.objectFit = 'fill';
            img.style.width = '100%';
            img.style.height = '100%';
          }
          break;
        case (IT.center):
          if (rotate) {
            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "center";
          }
          const top = parentHeight - imgHeight;
          const left = parentWidth - imgWidth;
          img.style.marginTop = top / 2 + 'px';
          img.style.marginLeft = left / 2 + 'px';
          break;
        case (IT.fitWidth):
          if (rotate) {
            scale = parentWidth / imgHeight;
            img.style.height = parentWidth.toString() + "px";
            img.style.marginLeft = '-' + imgWidth * scale + 'px';
            img.style.marginTop = (parentHeight / 2 - imgWidth * scale / 2) + 'px';

            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "top right";
          } else {
            scale = parentWidth / imgWidth;
            img.style.width = '100%';
            img.style.height = 'auto';
            img.style.marginTop = (parentHeight / 2 - imgHeight * scale / 2) + 'px';
            img.style.marginLeft = '0';
          }
          break;
        case (IT.fitHeight):
          if (rotate) {
            scale = parentHeight / imgWidth;
            img.style.width = parentHeight.toString() + "px";
            img.style.marginLeft = (-parentHeight + (parentWidth / 2 - imgHeight * scale / 2)) + 'px';

            img.style.transform = "rotate(270deg)";
            img.style.transformOrigin = "top right";
          } else {
            scale = parentHeight / imgHeight;
            img.style.width = 'auto';
            img.style.height = '100%';
            img.style.marginTop = '0';
            img.style.marginLeft = (parentWidth / 2 - imgWidth * scale / 2) + 'px';
          }
          break;
      }
    } else {
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.marginTop = '0';
      img.style.marginLeft = '0';
    }

    if (!forceBG) {
      if (this.props.setVideo) {
        this.props.setVideo(img instanceof HTMLVideoElement ? img : null);
      }

      this._image = img;
      this._scale = scale;

      const  appendOriginal = () => {
        if (this.props.removeChild && el.hasChildNodes()) {
          el.removeChild(el.children.item(0));
        }
        if (img instanceof HTMLVideoElement && this.props.pictureGrid && img.paused) {
          img.play();
        }
        if (img instanceof HTMLIFrameElement) {
          img.onload = () => {
            img.contentWindow.document.getElementsByClassName("copyright")[0].remove();
            img.contentWindow.document.getElementById("intro-start").click();
          }
        }

        // Grid cells: use a lightweight canvas copy instead of cloneNode()
        // (a cloned <video>/<img> would re-decode and double the decoded media +
        // GPU textures for every mirrored cell).
        this._appendGridCanvas(el, type, img, scale);
      }
      if (this.props.gridCoordinates) {
        for (let element of document.getElementsByClassName("copy-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
          if (element == el) {
            appendOriginal();
          } else {
            if (this.props.removeChild && element.hasChildNodes() && el.hasChildNodes()) {
              element.removeChild(element.children.item(0));
            }
            if (img instanceof HTMLVideoElement) {
              const cn = "canvas-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1];
              const canvas = this._getOrCreateCanvas(cn, img.videoWidth * scale, img.videoHeight * scale);
              canvas.style.marginTop = img.style.marginTop;
              canvas.style.marginLeft = img.style.marginLeft;
              canvas.style.transform = img.style.transform;
              canvas.style.transformOrigin = img.style.transformOrigin;
              element.appendChild(canvas);
            } else {
              this._appendGridCanvas(element as HTMLElement, type, img, scale);
            }
          }
        }
      } else {
        if (el && img && img.src == this.props.image.src) {
          appendOriginal();
        }
      }
    }
    if (blur) {
      if (!bg) return;
      const appendOriginalBG = () => {
        if (this.props.removeChild && bg.hasChildNodes()) {
          bg.removeChild(bg.children.item(0));
        }
        bg.appendChild(bgImg);
      }
      if (this.props.gridCoordinates) {
        for (let element of document.getElementsByClassName("copy-bg-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
          if (element == bg) {
            appendOriginalBG();
          } else {
            if (this.props.removeChild && element.hasChildNodes() && bg.hasChildNodes()) {
              element.removeChild(element.children.item(0));
            }
            if (img instanceof HTMLVideoElement || bgImg instanceof HTMLCanvasElement) {
              const cn = "canvas-bg-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1];
              const canvas = this._getOrCreateCanvas(cn, bgImg.width, bgImg.height);
              canvas.style.width = bgImg.style.width;
              canvas.style.height = bgImg.height;
              canvas.style.marginTop = bgImg.style.marginTop;
              canvas.style.marginLeft = bgImg.style.marginLeft;
              canvas.style.transform = bgImg.style.transform;
              element.appendChild(canvas);
            } else {
              element.appendChild(bgImg.cloneNode());
            }
          }
        }
      } else {
        appendOriginalBG();
      }

      if (this.props.gridCoordinates && type == null) {
        for (let canvas of document.getElementsByClassName("canvas-bg-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
          const context: any = (canvas as HTMLCanvasElement).getContext('2d');
          context.drawImage(img, 0, 0, parentWidth, parentHeight)
        }
      }
    }


    if (this.props.onLoaded) {
      this.props.onLoaded();
    }
  }

  shouldComponentUpdate(props: any): boolean {
    return (!this.props.image && props.image) ||
      (props.image && this.props.image &&
        (props.image.src !== this.props.image.src ||
          props.image.getAttribute("start") !== this.props.image.getAttribute("start") ||
          props.image.getAttribute("end") !== this.props.image.getAttribute("end"))) ||
      (props.scene && (props.scene.strobe || props.scene.fadeInOut) && props.toggleStrobe !== this.props.toggleStrobe) ||
      props.scene !== this.props.scene ||
      props.hasStarted !== this.props.hasStarted;
  }

  render() {
    if (!this.props.image) {
      return (
        <div
          className={this.props.className}
          style={{
            zIndex: 2,
            margin: '-5px -10px -10px -5px',
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            overflow: 'hidden',
          }}>
          <div
            ref={this.contentRef}
            style={{
              height: '100%',
              width: '100%',
              zIndex: 2,
              overflow: 'hidden',
              backgroundPosition: 'center',
              backgroundSize: 'contain',
              backgroundRepeat: 'no-repeat',
              position: 'absolute',
            }}/>
          <div
            ref={this.backgroundRef}
            style={{
              height: '100%',
              width: '100%',
              zIndex: 1,
              backgroundSize: 'cover',
              overflow: 'hidden'
            }}/>
        </div>
      );
    } else if (this.props.pictureGrid) {
      return (
        <animated.div
          className={this.props.className}
          ref={this.contentRef}/>
      );
    }

    let backgroundStyle = {};
    if (this.props.scene.backgroundType == BT.color) {
      backgroundStyle = {
        backgroundColor: this.props.scene.backgroundColor,
      };
    } else if (this.props.scene.backgroundType == BT.colorSet) {
      backgroundStyle = {
        backgroundColor: getRandomListItem(this.props.scene.backgroundColorSet),
      };
    } else if (this.props.scene.backgroundType == BT.colorRand) {
      backgroundStyle = {
        backgroundColor: getRandomColor(),
      };
    } else if (this.props.scene.backgroundType == BT.blur) {
      backgroundStyle = {
        filter: 'blur(' + this.props.scene.backgroundBlur + 'px)',
      };
    }
    if (this.props.scene.slide) {
      backgroundStyle = {
        ...backgroundStyle,
        overflow: 'hidden',
      }
    }
    let viewDiv;
    const imageClassName = this.props.gridCoordinates ? "copy-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1]: undefined;
    const backgroundClassName = !this.props.pictureGrid && this.props.scene.backgroundType == BT.blur && this.props.gridCoordinates ? "copy-bg-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1]: undefined;
    let imageDiv =
      <animated.div
        id="image"
        className={imageClassName}
        ref={this.contentRef}
        style={{
          height: '100%',
          width: '100%',
          zIndex: 2,
          backgroundPosition: 'center',
          backgroundSize: 'contain',
          backgroundRepeat: 'no-repeat',
          position: 'absolute',
          ...(this._vrActive() ? {visibility: 'hidden'} : {}),
        }}/>;
    let backgroundDiv =
      <animated.div
        ref={this.backgroundRef}
        className={backgroundClassName}
        style={{
          height: '100%',
          width: '100%',
          zIndex: -1,
          position: 'absolute',
          backgroundSize: 'cover',
          ...backgroundStyle
        }}/>;
    if (this.props.scene.strobe && this.props.scene.strobeLayer == SL.image) {
      if (this.props.scene.strobePulse ? this.props.scene.strobeDelayTF == TF.scene : this.props.scene.strobeTF == TF.scene) {
        imageDiv =
          <StrobeImage
            scene={this.props.scene}
            timeToNextFrame={this.props.timeToNextFrame}
            currentAudio={this.props.currentAudio}>
            {imageDiv}
          </StrobeImage>
      } else {
        imageDiv =
          <Strobe
            currentAudio={this.props.currentAudio}
            zIndex={2}
            toggleStrobe={this.props.toggleStrobe}
            timeToNextFrame={this.props.timeToNextFrame}
            scene={this.props.scene}
            strobeFunction={this.strobeImage.bind(this)}>
            {imageDiv}
          </Strobe>
      }
    }
    if (this.props.scene.zoom || this.props.scene.horizTransType != HTF.none || this.props.scene.vertTransType != VTF.none) {
      imageDiv =
        <ZoomMove
          scene={this.props.scene}
          reset={!this.props.scene.panning && !this.props.scene.fadeInOut && !this.props.scene.slide && !this.props.scene.crossFade}
          timeToNextFrame={this.props.timeToNextFrame}
          currentAudio={this.props.currentAudio}>
          {imageDiv}
        </ZoomMove>
    }
    if (this.props.scene.fadeInOut) {
      imageDiv =
        <FadeInOut
          toggleFade={this.props.toggleStrobe}
          currentAudio={this.props.currentAudio}
          timeToNextFrame={this.props.timeToNextFrame}
          scene={this.props.scene}
          fadeFunction={this.strobeImage.bind(this)}>
          {imageDiv}
        </FadeInOut>
    }
    if (this.props.scene.panning) {
      imageDiv =
        <Panning
          image={this.props.image}
          parentHeight={!!this._parentHeight ? this._parentHeight : this.contentRef.current?.parentElement?.offsetHeight}
          parentWidth={!!this._parentWidth ? this._parentWidth : this.contentRef.current?.parentElement?.offsetWidth}
          togglePan={this.props.toggleStrobe}
          currentAudio={this.props.currentAudio}
          timeToNextFrame={this.props.timeToNextFrame}
          scene={this.props.scene}
          panFunction={this.strobeImage.bind(this)}>
          {imageDiv}
        </Panning>
    }
    viewDiv =
      <React.Fragment>
        {imageDiv}
        {this.props.scene && this.props.scene.strobe && this.props.scene.strobeLayer == SL.background && (
          <Strobe
            currentAudio={this.props.currentAudio}
            zIndex={1}
            toggleStrobe={this.props.toggleStrobe}
            timeToNextFrame={this.props.timeToNextFrame}
            scene={this.props.scene}/>
        )}
        {backgroundDiv}
      </React.Fragment>
    if (this.props.scene.crossFade) {
      viewDiv =
        <CrossFade
          image={this.props.image}
          scene={this.props.scene}
          timeToNextFrame={this.props.timeToNextFrame}
          currentAudio={this.props.currentAudio}>
          {viewDiv}
        </CrossFade>
    }
    if (this.props.scene.slide) {
      viewDiv =
        <Slide
          image={this.props.image}
          scene={this.props.scene}
          timeToNextFrame={this.props.timeToNextFrame}
          currentAudio={this.props.currentAudio}>
          {viewDiv}
        </Slide>
    }

    const renderDiv =
      <animated.div
        style={{
          zIndex: 2,
          margin: '-5px -10px -10px -5px',
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          overflow: 'hidden',
        }}>
        {viewDiv}
        {this._vrActive() && (
          <StereoView image={this.props.image} isOverlay={this.props.isOverlay}/>
        )}
      </animated.div>

    if (this.props.setSceneCopy) {
      setImmediate(() => this.props.setSceneCopy(renderDiv));
    }

    return (
      renderDiv
    );
  }

  strobeImage() {
    const el = this.contentRef.current;
    const img = this._image;
    const scale = this._scale;
    const  appendOriginal = () => {
        el.appendChild(img);
        if (img instanceof HTMLVideoElement && img.paused) {
          img.play();
        }
    }
    if (this.props.gridCoordinates) {
      for (let element of document.getElementsByClassName("copy-" + this.props.gridCoordinates[0] + "-" + this.props.gridCoordinates[1])) {
        if (el && img && img.src == this.props.image.src) {
          if (element == el) {
            appendOriginal();
          } else {
            if (this.props.removeChild && element.hasChildNodes() && el.hasChildNodes()) {
              element.removeChild(element.children.item(0));
            }
            // Canvas copy, never cloneNode(): avoids re-decoding per cell.
            this._appendGridCanvas(element as HTMLElement, null, img, scale);
          }
        }
      }
    } else {
      if (el && img && img.src == this.props.image.src) {
        appendOriginal();
      }
    }
  }
}

(ImageView as any).displayName="ImageView";
