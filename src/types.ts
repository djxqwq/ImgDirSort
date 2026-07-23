// 图片文件接口
export interface ImageFile {
  id: string;
  name: string;
  path: string;
  url: string;
  size: number;
  type: string;
  lastModified: number;
  handle: FileSystemFileHandle | null;
}

// 文件夹接口
export interface FolderHandle {
  name: string;
  handle: FileSystemDirectoryHandle;
  path: string;
}

// 目标文件夹（带颜色和快捷键）
export interface TargetFolder {
  id: string;
  folder: FolderHandle;
  color: string;
  shortcutKey: number; // 1-9 数字快捷键
  moveCount: number;   // 已移动到该文件夹的图片数
}

// 操作历史记录
export interface HistoryOperation {
  id: string;
  type: 'move' | 'select' | 'unselect';
  images: ImageFile[];
  sourceFolder: FolderHandle | null;
  targetFolder: FolderHandle | null;
  timestamp: number;
}

// 文件夹颜色预设
export const FOLDER_COLORS = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4',
  '#3B82F6', '#8B5CF6', '#EC4899', '#78716C', '#14B8A6',
];

// 应用状态
export interface AppState {
  folders: FolderHandle[];
  currentFolder: FolderHandle | null;
  images: ImageFile[];
  selectedImages: ImageFile[];
  targetFolders: TargetFolder[];
  history: HistoryOperation[];
  currentImageIndex: number;
  isImageViewOpen: boolean;
  imageZoom: number;
  imageRotation: number;

  // Actions
  setFolders: (folders: FolderHandle[]) => void;
  setCurrentFolder: (folder: FolderHandle | null) => void;
  setImages: (images: ImageFile[]) => void;
  setSelectedImages: (images: ImageFile[]) => void;
  addTargetFolder: (folder: FolderHandle) => void;
  removeTargetFolder: (id: string) => void;
  setTargetFolders: (folders: TargetFolder[]) => void;
  incrementTargetMoveCount: (id: string) => void;
  addToHistory: (operation: Omit<HistoryOperation, 'id' | 'timestamp'>) => void;
  undo: () => void;
  setCurrentImageIndex: (index: number) => void;
  setIsImageViewOpen: (open: boolean) => void;
  setImageZoom: (zoom: number) => void;
  setImageRotation: (rotation: number) => void;
  resetImageView: () => void;
}