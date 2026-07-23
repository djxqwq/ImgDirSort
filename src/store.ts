import { create } from 'zustand';
import type { AppState, TargetFolder, FolderHandle, ImageFile } from './types';
import { FOLDER_COLORS } from './types';

// 可撤销的移动记录
export interface UndoableMove {
  id: string;
  image: ImageFile;
  fromFolder: FolderHandle;
  toFolder: FolderHandle;
  timestamp: number;
}

export const useAppStore = create<AppState>((set, get) => ({
  folders: [],
  currentFolder: null,
  images: [],
  selectedImages: [],
  targetFolders: [],
  history: [],
  currentImageIndex: 0,
  isImageViewOpen: false,
  imageZoom: 1,
  imageRotation: 0,

  setFolders: (folders) => set({ folders }),

  setCurrentFolder: (folder) => set({ currentFolder: folder }),

  setImages: (images) => set({ images }),

  setSelectedImages: (images) => set({ selectedImages: images }),

  addTargetFolder: (folder: FolderHandle) => {
    const state = get();
    if (state.targetFolders.some(tf => tf.folder.name === folder.name)) return;

    const usedColors = new Set(state.targetFolders.map(tf => tf.color));
    const availableColor = FOLDER_COLORS.find(c => !usedColors.has(c)) || FOLDER_COLORS[0];
    const usedKeys = new Set(state.targetFolders.map(tf => tf.shortcutKey));
    let shortcutKey = 1;
    while (usedKeys.has(shortcutKey) && shortcutKey <= 9) shortcutKey++;

    const newTarget: TargetFolder = {
      id: Date.now().toString(),
      folder,
      color: availableColor,
      shortcutKey: shortcutKey <= 9 ? shortcutKey : state.targetFolders.length + 1,
      moveCount: 0,
    };

    set({ targetFolders: [...state.targetFolders, newTarget] });
  },

  removeTargetFolder: (id) => set((state) => ({
    targetFolders: state.targetFolders.filter(tf => tf.id !== id)
  })),

  setTargetFolders: (folders) => set({ targetFolders: folders }),

  incrementTargetMoveCount: (id) => set((state) => ({
    targetFolders: state.targetFolders.map(tf =>
      tf.id === id ? { ...tf, moveCount: tf.moveCount + 1 } : tf
    )
  })),

  addToHistory: (operation) => set((state) => ({
    history: [
      ...state.history,
      {
        ...operation,
        id: Date.now().toString(),
        timestamp: Date.now(),
      }
    ]
  })),

  undo: () => {
    // 旧的撤销逻辑已废弃，由 HistoryPanel 的 moveUndoStack 替代
  },

  setCurrentImageIndex: (index) => set({ currentImageIndex: index }),

  setIsImageViewOpen: (open) => set({ isImageViewOpen: open }),

  setImageZoom: (zoom) => set({ imageZoom: zoom }),

  setImageRotation: (rotation) => set({ imageRotation: rotation }),

  resetImageView: () => set({
    imageZoom: 1,
    imageRotation: 0
  })
}));

// ====== 全局撤销栈（独立于 store，因为需要异步文件操作） ======
const MAX_UNDO = 50;
let undoStack: UndoableMove[] = [];
let undoListeners: Set<() => void> = new Set();

export function pushUndoMove(move: Omit<UndoableMove, 'id' | 'timestamp'>) {
  undoStack.unshift({
    ...move,
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    timestamp: Date.now(),
  });
  if (undoStack.length > MAX_UNDO) undoStack.pop();
  undoListeners.forEach(fn => fn());
}

export function popUndoMove(): UndoableMove | undefined {
  if (undoStack.length === 0) return undefined;
  const move = undoStack.shift()!;
  undoListeners.forEach(fn => fn());
  return move;
}

export function getUndoStack(): UndoableMove[] {
  return [...undoStack];
}

export function subscribeUndoStack(listener: () => void) {
  undoListeners.add(listener);
  return () => undoListeners.delete(listener);
}