import React from 'react';
import { Image as ImageIcon, Layers } from 'lucide-react';
import { FolderSelector } from './components/FolderSelector';
import { ImageGrid } from './components/ImageGrid';
import { ImageViewer } from './components/ImageViewer';
import { ActionPanel } from './components/ActionPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { NotificationPanel } from './components/NotificationPanel';
import { useAppStore } from './store';
import type { ImageFile } from './types';

function App() {
  const {
    setCurrentImageIndex,
    setIsImageViewOpen,
    images
  } = useAppStore();

  const handleImageClick = (image: ImageFile, index: number) => {
    setCurrentImageIndex(index);
    setIsImageViewOpen(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                <ImageIcon className="text-white" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">图片管理工具</h1>
                <p className="text-sm text-gray-500">高效管理您的图片集合</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-sm text-gray-600">
                <Layers size={16} />
                <span>共 {images.length} 张图片</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* 左侧边栏 */}
          <div className="lg:col-span-1 space-y-4">
            <FolderSelector />
            <ActionPanel />
            <HistoryPanel />
          </div>

          {/* 右侧主要内容 */}
          <div className="lg:col-span-3">
            <ImageGrid onImageClick={handleImageClick} />
          </div>
        </div>
      </main>

      {/* 全屏组件 */}
      <ImageViewer />
      <NotificationPanel />
    </div>
  );
}

export default App;