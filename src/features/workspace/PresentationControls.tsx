"use client";
import { canStart } from "@/features/phoneMic/PhoneMicHost";
import { ArrowLeft, ChevronLeft, ChevronRight, CornerUpLeft, Maximize, Mic, Minimize, Pause, Smartphone, Square } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import type { PresentationSlide } from "@/features/presentations/presentationTypes";
import type { WorkspaceController } from "./WorkspaceController";
import type { PresentationController } from "./PresentationController";
import { selectPresentation } from "./presentationSlice";

export function PresentationControls({ slides, ready, workspace, controller, onPhoneOptions }: {
  slides: PresentationSlide[];
  ready: boolean;
  workspace: WorkspaceController;
  controller: PresentationController;
  onPhoneOptions: () => void;
}) {
  const view = useAppSelector(selectPresentation);
  const state = useAppSelector((value) => value.workspace);
  const live = useAppSelector((value) => value.live);
  const authenticated = useAppSelector((value) => !!value.auth.accessToken);
  const index = slides.findIndex((slide) => slide.id === state.snapshot?.displayedSlideId);
  const reconnecting = state.mic.status === "reconnecting";
  const following = (reconnecting || state.mic.status === "listening") && !state.snapshot?.held;
  const busy = state.mic.status === "permission" || state.mic.status === "connecting";
  const paused = state.mic.status === "held" || state.mic.status === "error" ||
    state.mic.status === "listening" && !!state.snapshot?.held;
  const status = reconnecting ? "Reconnecting…" : busy ? "Starting" : state.mic.status === "error" ? "Following paused" :
    state.mic.status === "off" ? "Microphone off" : following ?
      live.status === "ready" && live.acceptsAudio ? "Following" : "Changing slide" : "On hold";
  const micStatus = state.phone === "computer" ? status :
    state.phone === "pairing" ? "Getting a pairing code…" :
    state.phone === "linking" ? "Connecting phone audio…" :
    state.phone === "paused" ? "Enable phone mic" :
    state.phone === "lost" ? "Phone disconnected" : "Phone · " + status;
  const phoneOptions = state.phone === "lost" || state.phone === "paused";
  const terminalError = live.status === "error" ? live.error : null;
  const error = state.mic.error || terminalError || view.fullscreenError || live.error;
  return <div className={`presentation-toolbar ${view.controlsVisible ? "" : "is-hidden"}`} data-presentation-controls inert={!view.controlsVisible} aria-hidden={!view.controlsVisible}>
    <div className="presentation-control-row" role="toolbar" aria-label="Presentation controls">
      <button className="presentation-workspace-button" onClick={() => void controller.exit()}><ArrowLeft size={18} aria-hidden="true" /> Presenter controls</button>
      <div className="presentation-navigation">
        <button aria-label="Previous slide" disabled={index <= 0} onClick={() => workspace.navigate(slides[index - 1].id)}><ChevronLeft size={18} aria-hidden="true" /></button>
        <span className="presentation-count" aria-label={index >= 0 ? `Slide ${index + 1} of ${slides.length}` : "No slide selected"}>{index >= 0 ? `${index + 1} / ${slides.length}` : "- / -"}</span>
        <button aria-label="Next slide" disabled={index < 0 || index >= slides.length - 1} onClick={() => workspace.navigate(slides[index + 1].id)}><ChevronRight size={18} aria-hidden="true" /></button>
        {state.snapshot?.returnPointId && <button aria-label="Return to main slide" onClick={() => workspace.navigate(state.snapshot!.returnPointId!)}><CornerUpLeft size={18} aria-hidden="true" /></button>}
      </div>
      <span className="presentation-status" role="status"><span className={`status-dot ${following && live.acceptsAudio ? "active" : ""}`} aria-hidden="true" />{micStatus}</span>
      {following ? <button onClick={() => workspace.capture.hold()}><Pause size={18} aria-hidden="true" /><span>Hold</span></button> :
        phoneOptions ? <button onClick={onPhoneOptions} aria-haspopup="dialog">
          <Smartphone size={18} aria-hidden="true" /><span>Mic options</span>
        </button> :
        <button disabled={!authenticated || !ready || !state.snapshot || busy || !canStart(state.phone)} onClick={() => void workspace.capture.start()}><Mic size={18} aria-hidden="true" /><span>{busy ? "Starting" : paused ? "Resume" : "Follow"}</span></button>}
      <button aria-label={busy ? "Cancel microphone startup" : "Stop following"} disabled={!busy && !reconnecting && state.mic.status !== "listening" && state.mic.status !== "held" && state.mic.status !== "error"} onClick={() => workspace.capture.stop()}><Square size={18} aria-hidden="true" /></button>
      <button aria-label={view.fullscreen ? "Exit full screen" : "Enter full screen"} onClick={() => void controller.toggleFullscreen()}>{view.fullscreen ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}</button>
    </div>
    {live.saveWarning && <p className="presentation-error" role="status">Some words may be missing from the saved transcript.</p>}
    {error && <p className="presentation-error" role="alert">{error}</p>}
  </div>;
}
