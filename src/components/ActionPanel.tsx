import React, { useState } from 'react';
import { Move, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { useAppStore, pushUndoMove } from '../store';
import { moveImages } from '../services/fileSystemService';
import { addNotification } from '../services/notificationService';
import type { TargetFolder } from '../types';

export const ActionPanel: React.FC = () => {
  const [isMoving, setIsMoving] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [moveResults, setMoveResults] = useState<{
    success: number;
    failed: number;
    errors: Array<{ image: string; error: string }>;
  } | null>(null);

  const {
    selectedImages,
    targetFolders,
    currentFolder,
    setImages,
    setSelectedImages,
    addToHistory,
    images,
    incrementTargetMoveCount,
  } = useAppStore();

  const selectedTarget = targetFolders.find(tf => tf.id === selectedTargetId);
  const canMove = selectedImages.length > 0 && selectedTarget !== undefined && !isMoving;

  const handleMove = async () => {
    if (!canMove || !selectedTarget) return;

    setIsMoving(true);
    setProgress({ current: 0, total: selectedImages.length });
    setMoveResults(null);

    try {
      const result = await moveImages(
        selectedImages,
        selectedTarget.folder,
        (current, total) => setProgress({ current, total })
      );

      setMoveResults({
        success: result.success.length,
        failed: result.failed.length,
        errors: result.failed.map(f => ({ image: f.image.name, error: f.error }))
      });

      const movedIds = result.success.map(img => img.id);
      setImages(images.filter(img => !movedIds.includes(img.id)));

      if (result.success.length > 0) {
        incrementTargetMoveCount(selectedTarget.id);

        // 推入撤销栈：用目标文件夹句柄读取文件，创建永久有效的 blob URL
        for (const img of result.success) {
          try {
            const freshFile = await img.handle.getFile();
            const freshUrl = URL.createObjectURL(freshFile);
            pushUndoMove({
              image: { ...img, url: freshUrl, handle: img.handle },
              fromFolder: currentFolder!,
              toFolder: selectedTarget.folder,
            });
          } catch {
            pushUndoMove({
              image: { ...img, handle: img.handle },
              fromFolder: currentFolder!,
              toFolder: selectedTarget.folder,
            });
          }
        }

        addToHistory({
          type: 'move',
          images: result.success,
          sourceFolder: currentFolder,
          targetFolder: selectedTarget.folder
        });

        const renameHint =
          result.renamed.length > 0
            ? `（其中 ${result.renamed.length} 张因重名已另存，如 ${result.renamed[0].finalName}）`
            : '';
        addNotification({
          type: 'success',
          title: '批量移动完成',
          message: `成功移动 ${result.success.length} 张图片到 ${selectedTarget.folder.name}${renameHint}`
        });
      }

      if (result.failed.length > 0) {
        addNotification({
          type: 'error',
          title: '部分失败',
          message: `${result.failed.length} 张图片移动失败`
        });
      }

      setSelectedImages(selectedImages.filter(img => !movedIds.includes(img.id)));
    } catch (error: any) {
      addNotification({
        type: 'error',
        title: '移动失败',
        message: error.message || '未知错误'
      });
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">批量操作</h3>

      {/* 选中信息 */}
      <div className="mb-4 p-3 bg-blue-50 rounded-md">
        <div className="text-sm text-blue-900">
          已选择 <span className="font-bold">{selectedImages.length}</span> 张图片
        </div>
        {selectedImages.length > 0 && (
          <div className="mt-1 text-xs text-blue-700">
            总大小: {(selectedImages.reduce((sum, img) => sum + img.size, 0) / (1024 * 1024)).toFixed(2)} MB
          </div>
        )}
      </div>

      {/* 选择目标 */}
      <div className="mb-3">
        <div className="text-sm font-medium text-gray-700 mb-2">移动到:</div>
        {targetFolders.length === 0 ? (
          <div className="text-xs text-gray-400 p-2 bg-gray-50 rounded-md">
            请先添加目标文件夹
          </div>
        ) : (
          <div className="space-y-1.5">
            {targetFolders.map((tf: TargetFolder) => (
              <label
                key={tf.id}
                className="flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors hover:bg-gray-50"
                style={{
                  borderColor: selectedTargetId === tf.id ? tf.color : '#e5e7eb',
                  backgroundColor: selectedTargetId === tf.id ? tf.color + '10' : 'transparent'
                }}
              >
                <input
                  type="radio"
                  name="batchTarget"
                  checked={selectedTargetId === tf.id}
                  onChange={() => setSelectedTargetId(tf.id)}
                  className="w-4 h-4"
                  style={{ accentColor: tf.color }}
                />
                <span
                  className="w-5 h-5 rounded flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: tf.color }}
                >
                  {tf.shortcutKey}
                </span>
                <span className="text-sm text-gray-700">{tf.folder.name}</span>
                <span className="text-xs text-gray-400 ml-auto">{tf.moveCount}张</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* 移动按钮 */}
      <button
        onClick={handleMove}
        disabled={!canMove}
        className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-md transition-colors ${
          canMove
            ? 'bg-blue-500 text-white hover:bg-blue-600'
            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
        }`}
      >
        {isMoving ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            移动中... {progress.current}/{progress.total}
          </>
        ) : (
          <>
            <Move size={18} />
            点击即移动（无需确认）
          </>
        )}
      </button>

      {/* 进度条 */}
      {isMoving && (
        <div className="mt-3">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* 移动结果 */}
      {moveResults && !isMoving && (
        <div className="mt-3 space-y-2">
          {moveResults.success > 0 && (
            <div className="flex items-center gap-2 p-2 bg-green-50 rounded-md text-sm">
              <CheckCircle2 className="text-green-600 flex-shrink-0" size={16} />
              <span className="text-green-900">成功移动 {moveResults.success} 张</span>
            </div>
          )}
          {moveResults.failed > 0 && (
            <div className="p-2 bg-red-50 rounded-md">
              <div className="flex items-center gap-2 text-sm mb-1">
                <XCircle className="text-red-600 flex-shrink-0" size={16} />
                <span className="text-red-900">{moveResults.failed} 张失败</span>
              </div>
              <div className="space-y-0.5 max-h-24 overflow-y-auto">
                {moveResults.errors.slice(0, 3).map((err, i) => (
                  <div key={i} className="text-xs text-red-600 truncate">• {err.image}</div>
                ))}
                {moveResults.errors.length > 3 && (
                  <div className="text-xs text-red-400">...还有 {moveResults.errors.length - 3} 项</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 p-2 bg-gray-50 rounded-md text-xs text-gray-500">
        提示：大图模式下按数字键 1-9 可逐张快速分类
      </div>
    </div>
  );
};