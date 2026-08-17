import { create } from 'zustand';

export type SidebarSection = 'library' | 'develop' | 'crop' | 'presets' | 'history' | 'collections' | 'export';
export type LocalTool = 'none' | 'brush' | 'linear' | 'radial';
export type BeforeAfterMode = 'off' | 'holdCompare' | 'sideBySide' | 'split';
/** 'fit' scales the image to the viewport; numeric values are literal zoom percentages (100 = 100%). */
export type ZoomLevel = 'fit' | number;

interface Toast {
  id: string;
  message: string;
  tone: 'info' | 'error';
}

interface UIState {
  activeSection: SidebarSection;
  zoom: ZoomLevel;
  isCropping: boolean;
  activeLocalTool: LocalTool;
  selectedLocalLayerId: string | null;
  beforeAfterMode: BeforeAfterMode;
  isExportDialogOpen: boolean;
  isFullscreen: boolean;
  isSpaceHeld: boolean;
  sidebarsCollapsed: boolean;
  toasts: Toast[];

  setSection: (s: SidebarSection) => void;
  setZoom: (z: ZoomLevel) => void;
  setCropping: (v: boolean) => void;
  setLocalTool: (t: LocalTool) => void;
  setSelectedLocalLayer: (id: string | null) => void;
  setBeforeAfterMode: (m: BeforeAfterMode) => void;
  setExportDialogOpen: (v: boolean) => void;
  setFullscreen: (v: boolean) => void;
  setSpaceHeld: (v: boolean) => void;
  setSidebarsCollapsed: (v: boolean) => void;
  pushToast: (message: string, tone?: Toast['tone']) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeSection: 'library',
  zoom: 'fit',
  isCropping: false,
  activeLocalTool: 'none',
  selectedLocalLayerId: null,
  beforeAfterMode: 'off',
  isExportDialogOpen: false,
  isFullscreen: false,
  isSpaceHeld: false,
  sidebarsCollapsed: false,
  toasts: [],

  setSection: (activeSection) => set({ activeSection }),
  setZoom: (zoom) => set({ zoom }),
  setCropping: (isCropping) => set({ isCropping }),
  setLocalTool: (activeLocalTool) => set({ activeLocalTool }),
  setSelectedLocalLayer: (selectedLocalLayerId) => set({ selectedLocalLayerId }),
  setBeforeAfterMode: (beforeAfterMode) => set({ beforeAfterMode }),
  setExportDialogOpen: (isExportDialogOpen) => set({ isExportDialogOpen }),
  setFullscreen: (isFullscreen) => set({ isFullscreen }),
  setSpaceHeld: (isSpaceHeld) => set({ isSpaceHeld }),
  setSidebarsCollapsed: (sidebarsCollapsed) => set({ sidebarsCollapsed }),
  pushToast: (message, tone = 'info') =>
    set((state) => ({ toasts: [...state.toasts, { id: `${Date.now()}_${Math.random()}`, message, tone }] })),
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
