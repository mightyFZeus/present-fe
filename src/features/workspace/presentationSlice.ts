import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "@/store/store";
import { deckCleared, deckSelected, micChanged, phoneChanged, workspaceReset } from "./workspaceSlice";

export interface PresentationState {
  active: boolean;
  controlsVisible: boolean;
  phoneOptionsOpen: boolean;
  fullscreen: boolean;
  fullscreenError: string | null;
}
const initialState: PresentationState = {
  active: false,
  controlsVisible: true,
  phoneOptionsOpen: false,
  fullscreen: false,
  fullscreenError: null,
};
const slice = createSlice({
  name: "presentation",
  initialState,
  reducers: {
    presentationEntered(state) { state.active = true; state.controlsVisible = true; },
    presentationExited: () => initialState,
    presentationPhoneOptionsChanged(state, action: PayloadAction<boolean>) {
      state.phoneOptionsOpen = state.active && action.payload;
    },
    presentationControlsShown(state) { state.controlsVisible = true; },
    presentationControlsHidden(state) { if (state.active) state.controlsVisible = false; },
    presentationFullscreenChanged(state, action: PayloadAction<boolean>) {
      state.fullscreen = action.payload;
    },
    presentationFullscreenError(state, action: PayloadAction<string | null>) {
      state.fullscreenError = action.payload;
      if (action.payload) state.controlsVisible = true;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(phoneChanged, (state, action) => {
      // Hold and Mute leave the phone paired. Only a lost link opens recovery by itself.
      if (action.payload === "paused") return; // A late Hold acknowledgment must keep manual options open.
      state.phoneOptionsOpen = state.active && action.payload === "lost";
      if (state.phoneOptionsOpen) state.controlsVisible = true;
    });
    builder.addCase(micChanged, (state, action) => {
      if (action.payload.status === "listening") state.active = true;
      if (action.payload.status !== "listening") state.controlsVisible = true;
    });
    builder.addCase(deckSelected, () => initialState);
    builder.addCase(deckCleared, () => initialState);
    builder.addCase(workspaceReset, () => initialState);
  },
});
export const {
  presentationEntered, presentationExited, presentationPhoneOptionsChanged, presentationControlsShown,
  presentationControlsHidden, presentationFullscreenChanged, presentationFullscreenError,
} = slice.actions;
export const presentationReducer = slice.reducer;
export function selectPresentation(state: RootState): PresentationState {
  return (state as RootState & { presentation?: PresentationState }).presentation ?? initialState;
}
