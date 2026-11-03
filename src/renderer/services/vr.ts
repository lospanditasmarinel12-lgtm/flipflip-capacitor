import { isCapacitor } from "./platform";

type Listener = () => void;

/**
 * Transient, per-scene VR (side-by-side stereo) state.
 *
 * This is intentionally NOT part of the persisted scene/config model: the VR
 * toggle lives only for as long as the current scene is playing and resets when
 * the player unmounts or advances to another scene.
 *
 * The state is a lightweight observable so deep renderer components (ImageView
 * / StereoView) can react without prop drilling through SourceScraper and
 * LiveShowPlayer.
 */
class VrState {
  private _enabled = false;
  private listeners = new Set<Listener>();

  get enabled(): boolean {
    return this._enabled;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setEnabled(enabled: boolean) {
    if (this._enabled === enabled) return;
    this._enabled = enabled;
    this.applyOrientation(enabled);
    this.listeners.forEach((l) => {
      try { l(); } catch (e) { /* no-op */ }
    });
  }

  /** Locks landscape while VR is active and unlocks on exit (Capacitor only). */
  private applyOrientation(enabled: boolean) {
    if (!isCapacitor()) return;
    (async () => {
      try {
        const { ScreenOrientation } = await import("@capacitor/screen-orientation");
        if (enabled) {
          await ScreenOrientation.lock({ orientation: "landscape" });
        } else {
          await ScreenOrientation.unlock();
        }
      } catch (e) {
        console.warn("[vr] screen orientation lock unavailable:", e);
      }
    })();
  }
}

export const vrState = new VrState();
