// Keep phone controls separate from the microphone permission and audio handshake.
export type FollowAction = "start" | "hold" | "resume" | "stop";
export type FollowState = "reconnecting" | "off" | "ready" | "starting" | "live" | "held" | "resumable" | "stopped";

export function isFollowAction(value: unknown): value is FollowAction {
  return value === "start" || value === "hold" || value === "resume" || value === "stop";
}

export function isFollowState(value: unknown): value is FollowState {
  return value === "reconnecting" || value === "off" || value === "ready" || value === "starting" ||
    value === "live" || value === "held" || value === "resumable" || value === "stopped";
}

export function canRequest(action: FollowAction, state: FollowState) {
  switch (action) {
    case "start": return state === "ready";
    case "resume": return state === "resumable";
    case "hold": return state === "live" || state === "reconnecting";
    case "stop": return state === "reconnecting" || state === "starting" || state === "live" || state === "held" || state === "resumable";
  }
}
