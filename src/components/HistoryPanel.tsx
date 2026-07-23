import React, { useEffect, useState, useCallback } from 'react';
import { Undo2, RotateCcw, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { getUndoStack, subscribeUndoStack, popUndoMove, useAppStore } from '../store';
import { moveSingleImage } from '../services/fileSystemService';
import { notify } from '../services/notificationService';
import type { UndoableMove } from '../store';
import type { ImageFile } from '../types';

export const HistoryPanel: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [undoStack, setUndoStack] = useState<UndoableMove[]>(getUndoStack());
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ id: string; ok: boolean } | null>(null);

  const { currentFolder, setImages, images } = useAppStore();

  useEffect(() => {
    return subscribeUndoStack(() => setUndoStack(getUndoStack()));
  }, []);

  const handleUndo = useCallback(async (move: UndoableMove) => {
    setUndoingId(move.id);
    setFeedback(null);

    try {
      // move.image.handle 指向目标文件夹中的文件
      // moveSingleImage 将其移回源文件夹
      const result = await moveSingleImage(move.image, move.fromFolder);

      if (result.success) {
        const finalName = result.finalName ?? move.image.name;
        const newHandle = result.newHandle
          ?? (await move.fromFolder.handle.getFileHandle(finalName));
        const newFile = await newHandle.getFile();
        const newUrl = URL.createObjectURL(newFile);

        const restoredImage: ImageFile = {
          id: move.image.id,
          name: finalName,
          path: `${move.fromFolder.name}/${finalName}`,
          url: newUrl,
          size: newFile.size,
          type: newFile.type,
          lastModified: newFile.lastModified,
          handle: newHandle as FileSystemFileHandle,
        };

        setImages([restoredImage, ...images]);
        setFeedback({ id: move.id, ok: true });

        const renameHint = result.renamed ? `（另存为 ${finalName}）` : '';
        notify.success('已撤销', `"${move.image.name}" 已移回 ${move.fromFolder.name}${renameHint}`);
        popUndoMove();
      } else {
        setFeedback({ id: move.id, ok: false });
        notify.error('撤销失败', result.error || '无法移回文件');
        setTimeout(() => setFeedback(null), 2000);
      }
    } catch (error: any) {
      setFeedback({ id: move.id, ok: false });
      notify.error('撤销失败', error.message || '未知错误');
      setTimeout(() => setFeedback(null), 2000);
    } finally {
      setUndoingId(null);
      if (feedback?.ok !== false) {
        setTimeout(() => setFeedback(null), 2000);
      }
    }
  }, [currentFolder, images, setImages]);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <RotateCcw size={20} className="text-gray-700" />
          <div>
            <h3 className="font-semibold text-gray-800">撤销移动</h3>
            <p className="text-sm text-gray-500">
              {undoStack.length > 0
                ? `可撤销 ${undoStack.length} 次操作`
                : '暂无操作'}
            </p>
          </div>
        </div>
        <div className={`transition-transform text-gray-500 ${isExpanded ? 'rotate-180' : ''}`}>
          ▼
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-gray-200 max-h-72 overflow-y-auto">
          {undoStack.length === 0 ? (
            <div className="p-6 text-center text-gray-400 text-sm">
              <Undo2 size={28} className="mx-auto mb-2 opacity-30" />
              暂无可撤销的移动操作
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {undoStack.map((move) => (
                <div key={move.id} className="p-3 flex items-center gap-3 hover:bg-gray-50 transition-colors">
                  <div className="w-10 h-10 bg-gray-100 rounded flex-shrink-0 overflow-hidden">
                    <img
                      src={move.image.url}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // 如果 blob URL 失效，显示占位
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-800 truncate">{move.image.name}</div>
                    <div className="text-xs text-gray-500">
                      {move.fromFolder.name} → {move.toFolder.name}
                    </div>
                  </div>

                  {feedback?.id === move.id ? (
                    <div className={`flex items-center gap-1 text-xs font-medium ${
                      feedback.ok ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {feedback.ok ? (
                        <><CheckCircle2 size={14} /> 已撤销</>
                      ) : (
                        <><XCircle size={14} /> 失败</>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => handleUndo(move)}
                      disabled={undoingId !== null}
                      className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors disabled:opacity-50"
                      title="撤销此移动，将文件移回源文件夹"
                    >
                      {undoingId === move.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Undo2 size={14} />
                      )}
                      撤销
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};