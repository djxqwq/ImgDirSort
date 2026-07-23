import React, { useState } from 'react';
import { FolderPlus, FolderOpen, Trash2, Check, Plus, Tag } from 'lucide-react';
import { useAppStore } from '../store';
import { selectFolder, checkFileSystemSupport, readImagesFromFolder } from '../services/fileSystemService';
import type { FolderHandle, TargetFolder } from '../types';

export const FolderSelector: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    folders,
    currentFolder,
    targetFolders,
    setFolders,
    setCurrentFolder,
    addTargetFolder,
    removeTargetFolder,
    setImages,
    addToHistory
  } = useAppStore();

  const handleSelectSourceFolder = async () => {
    if (!checkFileSystemSupport()) {
      setError('您的浏览器不支持文件系统API');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const folderHandle = await selectFolder();
      if (folderHandle) {
        const exists = folders.some(f => f.name === folderHandle.name);
        if (!exists) {
          setFolders([...folders, folderHandle]);
        }
        setCurrentFolder(folderHandle);
        const images = await readImagesFromFolder(folderHandle);
        setImages(images);
        addToHistory({
          type: 'select',
          images,
          sourceFolder: folderHandle,
          targetFolder: null
        });
      }
    } catch (err: any) {
      setError(err.message || '选择文件夹失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectExistingSource = async (folder: FolderHandle) => {
    setLoading(true);
    setError(null);
    try {
      setCurrentFolder(folder);
      const images = await readImagesFromFolder(folder);
      setImages(images);
      addToHistory({
        type: 'select',
        images,
        sourceFolder: folder,
        targetFolder: null
      });
    } catch (err: any) {
      setError(err.message || '读取文件夹失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAddTargetFolder = async () => {
    if (!checkFileSystemSupport()) {
      setError('您的浏览器不支持文件系统API');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const folderHandle = await selectFolder();
      if (folderHandle) {
        addTargetFolder(folderHandle);
        // 同时保存到文件夹列表
        const exists = folders.some(f => f.name === folderHandle.name);
        if (!exists) {
          setFolders([...folders, folderHandle]);
        }
      }
    } catch (err: any) {
      setError(err.message || '选择目标文件夹失败');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveSourceFolder = (folderName: string) => {
    const newFolders = folders.filter(f => f.name !== folderName);
    setFolders(newFolders);
    if (currentFolder?.name === folderName) {
      setCurrentFolder(null);
      setImages([]);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800">文件夹管理</h3>
        {error && (
          <div className="text-sm text-red-600 bg-red-50 px-3 py-1 rounded">{error}</div>
        )}
      </div>

      {/* 源文件夹选择 */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm font-medium text-gray-700">源文件夹:</label>
          <button
            onClick={handleSelectSourceFolder}
            disabled={loading}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm transition-colors"
          >
            <FolderPlus size={16} />
            {loading ? '加载中...' : '选择文件夹'}
          </button>
        </div>
        {currentFolder && (
          <div className="flex items-center gap-2 p-2 bg-blue-50 rounded-md">
            <FolderOpen className="text-blue-600" size={20} />
            <div className="flex-1">
              <div className="font-medium text-blue-900">{currentFolder.name}</div>
              <div className="text-xs text-blue-600">当前图片源</div>
            </div>
            <button
              onClick={() => { setCurrentFolder(null); setImages([]); }}
              className="p-1 text-gray-500 hover:text-red-600 transition-colors"
              title="关闭文件夹"
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </div>

      {/* 多目标文件夹选择 */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700">
            目标文件夹 ({targetFolders.length}个):
          </label>
          <button
            onClick={handleAddTargetFolder}
            disabled={loading || targetFolders.length >= 9}
            className="flex items-center gap-1 px-2 py-1 bg-green-500 text-white rounded-md hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-xs transition-colors"
          >
            <Plus size={14} />
            添加目标文件夹
          </button>
        </div>

        {targetFolders.length === 0 ? (
          <div className="text-xs text-gray-400 p-3 bg-gray-50 rounded-md text-center">
            点击"添加目标文件夹"添加分类目标，最多9个。在大图模式下按数字键1-9快速分类。
          </div>
        ) : (
          <div className="space-y-2">
            {targetFolders.map((tf: TargetFolder) => (
              <div
                key={tf.id}
                className="flex items-center gap-2 p-2 rounded-md border"
                style={{ borderColor: tf.color + '40', backgroundColor: tf.color + '10' }}
              >
                <div
                  className="w-7 h-7 rounded-md flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                  style={{ backgroundColor: tf.color }}
                  title={`快捷键: ${tf.shortcutKey}`}
                >
                  {tf.shortcutKey}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{tf.folder.name}</div>
                  <div className="text-xs text-gray-500">
                    已移动 <span className="font-medium" style={{ color: tf.color }}>{tf.moveCount}</span> 张
                  </div>
                </div>
                <button
                  onClick={() => removeTargetFolder(tf.id)}
                  className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                  title="移除目标"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 已保存的文件夹列表 */}
      {folders.length > 0 && (
        <div>
          <div className="text-sm font-medium text-gray-700 mb-2">已保存的文件夹:</div>
          <div className="grid grid-cols-1 gap-2">
            {folders.map((folder) => {
              const isTarget = targetFolders.some(tf => tf.folder.name === folder.name);
              return (
                <div
                  key={folder.name}
                  className={`flex items-center justify-between p-2 rounded-md border transition-colors cursor-pointer ${
                    currentFolder?.name === folder.name
                      ? 'border-blue-300 bg-blue-50'
                      : isTarget
                      ? 'border-green-300 bg-green-50'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                  onClick={() => handleSelectExistingSource(folder)}
                >
                  <div className="flex items-center gap-2">
                    <FolderOpen
                      size={18}
                      className={
                        currentFolder?.name === folder.name
                          ? 'text-blue-600'
                          : isTarget
                          ? 'text-green-600'
                          : 'text-gray-600'
                      }
                    />
                    <span className="text-sm text-gray-700">{folder.name}</span>
                    {currentFolder?.name === folder.name && (
                      <Check size={14} className="text-blue-600" />
                    )}
                    {isTarget && (
                      <Tag size={12} className="text-green-600" />
                    )}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveSourceFolder(folder.name);
                    }}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                    title="移除"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!checkFileSystemSupport() && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
          <p className="text-sm text-yellow-800">
            您的浏览器不支持文件系统API。请使用Chrome 86+、Edge 86+等现代浏览器。
          </p>
        </div>
      )}
    </div>
  );
};