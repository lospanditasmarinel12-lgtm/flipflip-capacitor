import * as React from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Switch,
} from "@mui/material";

import { useStore } from "../stores/flipflipStore";
import {
  cancelMediaImport,
  confirmMediaImport,
  getMediaImportWarningState,
  setImportWarningEnabled,
  setMediaOptimizationEnabled,
  subscribeMediaImportWarning,
} from "../services/media-import-warning";

interface Step {
  title: string;
  body: React.ReactNode;
}

const STEPS: Array<Step> = [
  {
    title: "Before You Import",
    body: (
      <React.Fragment>
        <DialogContentText component="div">
          FlipFlip+ is a desktop app (Electron) wrapped for mobile with Capacitor, running inside your
          phone's WebView.
        </DialogContentText>
        <DialogContentText component="div">
          Mobile operating systems give each app a strict, hidden RAM limit. iOS — and Android under memory
          pressure — will force-quit an app that exceeds it, silently, with no error.
        </DialogContentText>
        <DialogContentText component="div">
          A slideshow decodes images into memory. A single high-resolution or HDR photo can balloon to 50–100 MB
          once decoded. Just a few at once can exceed the budget and shut the app down mid-show.
        </DialogContentText>
      </React.Fragment>
    ),
  },
  {
    title: "What FlipFlip+ Does About It",
    body: (
      <React.Fragment>
        <DialogContentText component="div">
          To prevent out-of-memory crashes, FlipFlip+ runs a native media-optimization engine automatically as you
          import:
        </DialogContentText>
        <DialogContentText component="div">
          <ul style={{margin: '8px 0 0', paddingLeft: 20}}>
            <li>
              <b>Images:</b> heavy files (HDR, larger than about 1080p, HEIC/HEIF, or over ~8 MB) are converted
              to SDR 1080p.
            </li>
            <li>
              <b>Audio:</b> oversized or phone-unsupported tracks (large WAV/AIFF, .ogg, .opus, .wma) are
              re-encoded to AAC 256 kbps.
            </li>
            <li>Animated GIF/WebP are never converted, and FLAC stays lossless.</li>
          </ul>
        </DialogContentText>
        <DialogContentText component="div">
          The result: smooth playback, smaller storage, and no out-of-memory shutdowns.
        </DialogContentText>
      </React.Fragment>
    ),
  },
  {
    title: "Your Choice",
    body: (
      <React.Fragment>
        <DialogContentText component="div">
          How long optimization takes depends on your files and your phone. Small batches finish quickly, but 4K
          or high-bitrate videos can take many minutes each.
        </DialogContentText>
        <DialogContentText component="div">
          You have two options:
        </DialogContentText>
        <DialogContentText component="div">
          <ul style={{margin: '8px 0 0', paddingLeft: 20}}>
            <li>
              <b>On-device (recommended):</b> let FlipFlip+ optimize your media during import.
            </li>
            <li>
              <b>Pre-optimized:</b> convert your media on a PC first (1080p SDR, H.264/HEVC video, AAC audio) and
              import it untouched.
            </li>
          </ul>
        </DialogContentText>
      </React.Fragment>
    ),
  },
];

/**
 * Mobile-safe explainer shown before a local media import (Source Library /
 * Audio Library). It is mounted once from Meta and driven by the
 * media-import-warning singleton so any library screen can open it.
 */
export default class MediaImportWarningDialog extends React.Component {
  readonly state: {
    open: boolean;
    step: number;
    dontShowAgain: boolean;
  } = {
    open: getMediaImportWarningState().open,
    step: 0,
    dontShowAgain: false,
  };

  private unsub: (() => void) | null = null;

  componentDidMount() {
    this.unsub = subscribeMediaImportWarning(() => {
      const next = getMediaImportWarningState();
      if (next.open && !this.state.open) {
        // Fresh open: reset the walkthrough.
        this.setState({open: true, step: 0, dontShowAgain: false});
      } else {
        this.setState({open: next.open});
      }
    });
  }

  componentWillUnmount() {
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
  }

  handleImport() {
    if (this.state.dontShowAgain) {
      setImportWarningEnabled(false);
    }
    confirmMediaImport();
  }

  render() {
    if (!this.state.open) return null;
    const config = useStore.getState()?.config;
    const optimizeOn = config?.generalSettings?.mediaOptimizationEnabled ?? true;
    const step = STEPS[this.state.step];
    const isLast = this.state.step === STEPS.length - 1;

    return (
      <Dialog
        open
        onClose={() => cancelMediaImport()}
        maxWidth="sm"
        fullWidth
        aria-labelledby="media-import-warning-title"
        slotProps={{
          container: {sx: {
            // Respect device safe areas (notch / home indicator) on every side.
            pt: 'calc(16px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))',
            pb: 'calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
            pl: 'calc(16px + var(--safe-area-inset-left, env(safe-area-inset-left, 0px)))',
            pr: 'calc(16px + var(--safe-area-inset-right, env(safe-area-inset-right, 0px)))',
          }},
          paper: {sx: {
            // Clamp to the viewport and scroll content on short / landscape
            // screens instead of overflowing.
            maxWidth: {xs: 'calc(100vw - 32px)'},
            m: {xs: 1, sm: 2},
            maxHeight: 'calc(var(--app-height, 100vh) - 32px)',
            display: 'flex',
            flexDirection: 'column',
          }},
        }}>
        <DialogTitle id="media-import-warning-title">{step.title}</DialogTitle>
        <DialogContent sx={{overflowY: 'auto'}}>
          {step.body}
          {isLast && (
            <Box sx={{mt: 2}}>
              <FormControlLabel
                control={
                  <Switch
                    checked={optimizeOn}
                    color="secondary"
                    onChange={(_, checked) => setMediaOptimizationEnabled(checked)}/>
                }
                label="Optimize media on import"/>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={this.state.dontShowAgain}
                    onChange={(_, checked) => this.setState({dontShowAgain: checked})}/>
                }
                label="Don't show this again"/>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          {this.state.step === 0 && (
            <Button onClick={() => cancelMediaImport()} color="secondary">
              Not now
            </Button>
          )}
          {this.state.step > 0 && (
            <Button onClick={() => this.setState({step: this.state.step - 1})} color="secondary">
              Back
            </Button>
          )}
          {!isLast && (
            <Button
              onClick={() => this.setState({step: this.state.step + 1})}
              color="primary"
              variant="contained">
              Next
            </Button>
          )}
          {isLast && (
            <Button onClick={this.handleImport.bind(this)} color="primary" variant="contained" autoFocus>
              Import
            </Button>
          )}
        </DialogActions>
      </Dialog>
    );
  }
}

(MediaImportWarningDialog as any).displayName = "MediaImportWarningDialog";
