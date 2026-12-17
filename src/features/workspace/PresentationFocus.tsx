"use client";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useAppSelector, useAppStore } from "@/store/hooks";
import type { PresentationSlide } from "@/features/presentations/presentationTypes";
import type { WorkspaceController } from "./WorkspaceController";
import { MicrophoneNotice } from "@/features/audio/MicrophoneNotice";
import { micNoticeDismissed } from "./workspaceSlice";
import { PresentationController } from "./PresentationController";
import { PresentationControls } from "./PresentationControls";
import { RecentSpeech } from "./RecentSpeech";
import { PhoneMicDialogs } from "@/features/phoneMic/PhoneMicControls";
import { presentationPhoneOptionsChanged, selectPresentation } from "./presentationSlice";
import "./presentation.css";

export function PresentationFocus({ children, slides, ready, workspace }: {
  children: ReactNode;
  slides: PresentationSlide[];
  ready: boolean;
  workspace: WorkspaceController;
}) {
  const store = useAppStore();
  const view = useAppSelector(selectPresentation);
  const issue = useAppSelector((state) => state.workspace.mic.issue);
  const stopping = useAppSelector((state) => state.live.status === "stopping");
  const controller = useMemo(() => new PresentationController(store, workspace), [store, workspace]);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    controller.attach(root.current);
    return () => controller.detach();
  }, [controller]);
  return <div className={`studio presentation-host ${view.active ? "presentation-active" : ""}`} id="presentation-stage" tabIndex={-1} ref={root}>
    {children}
    <RecentSpeech presentation={view.active} />
    {issue && <MicrophoneNotice issue={issue}
      dismiss={() => store.dispatch(micNoticeDismissed())}
      retry={() => void workspace.capture.start()}
      busy={!ready || stopping}
    />}
    <PhoneMicDialogs capture={workspace.capture} ready={ready} />
    {view.active && <PresentationControls slides={slides} ready={ready} workspace={workspace} controller={controller}
      onPhoneOptions={() => store.dispatch(presentationPhoneOptionsChanged(true))} />}
  </div>;
}
