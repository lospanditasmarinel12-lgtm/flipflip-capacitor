import { produce } from "immer";
import { isCapacitor } from "./platform";
import { useStore } from "../stores/flipflipStore";

/**
 * Media-import warning gate.
 *
 * FlipFlip+ runs a desktop (Electron) UI inside a Capacitor WebView on mobile.
 * Mobile OSes cap per-app RAM and will silently force-quit an app that exceeds
 * it while decoding large images, so a native media optimizer runs on import.
 *
 * This gate shows a short mobile-safe explainer before the first picker of a
 * local import (Source Library / Audio Library) and lets the user pick between
 * on-device optimization and untouched (pre-optimized) imports.
 *
 * Kept free of React so the library components and the dialog can share it
 * without a circular import (mirrors services/convert-state.ts).
 */
export interface MediaImportWarningState {
  open: boolean;
}

let state: MediaImportWarningState = { open: false };
let pending: (() => void) | null = null;

const listeners = new Set<() => void>();
const notify = () => {
  for (const fn of listeners) fn();
};

export function getMediaImportWarningState(): MediaImportWarningState {
  return { ...state };
}

export function subscribeMediaImportWarning(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Whether the warning should be shown at all (Capacitor + user hasn't opted out). */
export function isImportWarningEnabled(): boolean {
  return useStore.getState()?.config?.generalSettings?.mediaImportWarningEnabled ?? true;
}

/**
 * Gate a local media import behind the warning. On non-mobile (or once the user
 * disabled the warning) the import proceeds immediately.
 */
export function requestMediaImport(onProceed: () => void): void {
  if (!isCapacitor() || !isImportWarningEnabled()) {
    onProceed();
    return;
  }
  pending = onProceed;
  state = { open: true };
  notify();
}

/** User confirmed: run the pending import (once) and close. */
export function confirmMediaImport(): void {
  const run = pending;
  pending = null;
  state = { open: false };
  notify();
  if (run) {
    try {
      run();
    } catch (e) {
      console.error("[media-import-warning] import failed:", e);
    }
  }
}

/** User cancelled: drop the pending import (no picker is launched). */
export function cancelMediaImport(): void {
  pending = null;
  state = { open: false };
  notify();
}

function updateGeneralSettings(fn: (settings: any) => void): void {
  const config = useStore.getState()?.config;
  if (!config) return;
  const nextConfig = produce(config, (draft: any) => {
    fn(draft.generalSettings);
  });
  useStore.setState({ config: nextConfig });
}

/** Persist the "don't show again" choice (also exposed from Settings). */
export function setImportWarningEnabled(enabled: boolean): void {
  updateGeneralSettings((s) => {
    s.mediaImportWarningEnabled = enabled;
  });
}

/** Persist the on-device optimization choice (same setting as Settings). */
export function setMediaOptimizationEnabled(enabled: boolean): void {
  updateGeneralSettings((s) => {
    s.mediaOptimizationEnabled = enabled;
  });
}
