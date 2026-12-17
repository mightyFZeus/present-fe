export const microphoneIssues = {
  blocked: {
    title: "Allow microphone access",
    message: "Open this site’s permissions in your browser and allow the microphone. If access is still blocked, check your device’s privacy settings.",
  },
  muted: {
    title: "Your microphone is muted",
    message: "Unmute your microphone on your device or headset, then try again.",
  },
  unavailable: {
    title: "Microphone unavailable",
    message: "Check that your microphone is connected and selected as the audio input. Close any other app that’s using it, then try again.",
  },
  unsupported: {
    title: "Microphone access unavailable",
    message: "Open Prezntly over HTTPS in a browser that supports microphone access.",
  },
} as const;

export type MicrophoneIssue = keyof typeof microphoneIssues;

// Classify only failures from microphone acquisition, never connection or worklet errors.
export function accessIssue(error: unknown): MicrophoneIssue {
  const name = error && typeof error === "object" && "name" in error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  return name === "NotSupportedError" ? "unsupported" : "unavailable";
}
