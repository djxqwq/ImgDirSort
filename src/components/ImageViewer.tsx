import React, { useEffect, useRef, useState, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, RotateCw, ChevronLeft, ChevronRight, Maximize2, Minimize2, MoveRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAppStore, pushUndoMove } from '../store';
import { moveSingleImage } from '../services/fileSystemService';
import { notify } from '../services/notificationService';
import type { TargetFolder } from '../types';

export const ImageViewer: React.FC = () => {
  const {
    images,
    currentImageIndex,
    isImageViewOpen,
    imageZoom,
    imageRotation,
    targetFolders,
    currentFolder,
    setCurrentImageIndex,
    setIsImageViewOpen,
    setImageZoom,
    setImageRotation,
    resetImageView,
    setImages,
    addToHistory,
    incrementTargetMoveCount,
  } = useAppStore();

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [movingTo, setMovingTo] = useState<string | null>(null); // 正在移动到的文件夹id
  const [moveFeedback, setMoveFeedback] = useState<{ type: 'success' | 'error'; folderName: string } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const currentImage = images[currentImageIndex];

  // 重置位置当图片改变时
  useEffect(() => {
    setPosition({ x: 0, y: 0 });
    setMoveFeedback(null);
  }, [currentImageIndex]);

  // 移动图片到目标文件夹
  const moveToFolder = useCallback(async (targetFolder: TargetFolder) => {
    if (!currentImage || movingTo) return;

    setMovingTo(targetFolder.id);
    setMoveFeedback(null);

    try {
      const result = await moveSingleImage(currentImage, targetFolder.folder);

      if (result.success) {
        const finalName = result.finalName ?? currentImage.name;
        const movedImage = { ...currentImage, name: finalName };

        // 更新列表
        const newImages = images.filter(img => img.id !== currentImage.id);
        setImages(newImages);
        incrementTargetMoveCount(targetFolder.id);

        // 记录历史
        addToHistory({
          type: 'move',
          images: [movedImage],
          sourceFolder: currentFolder,
          targetFolder: targetFolder.folder,
        });

        setMoveFeedback({
          type: 'success',
          folderName: result.renamed
            ? `${targetFolder.folder.name}（另存为 ${finalName}）`
            : targetFolder.folder.name,
        });

        // 推入撤销栈：用目标文件夹句柄读取文件，创建永久有效的 blob URL
        const undoHandle = result.newHandle ?? currentImage.handle;
        try {
          const freshFile = await undoHandle.getFile();
          const freshUrl = URL.createObjectURL(freshFile);
          pushUndoMove({
            image: {
              ...movedImage,
              url: freshUrl,
              handle: undoHandle,
            },
            fromFolder: currentFolder!,
            toFolder: targetFolder.folder,
          });
        } catch {
          pushUndoMove({
            image: {
              ...movedImage,
              handle: undoHandle,
            },
            fromFolder: currentFolder!,
            toFolder: targetFolder.folder,
          });
        }

        // 自动跳到下一张
        setTimeout(() => {
          setMoveFeedback(null);
          setMovingTo(null);
          if (newImages.length === 0) {
            setIsImageViewOpen(false);
            resetImageView();
            notify.success('全部完成', '所有图片已分类完毕');
          } else {
            // 如果当前索引超出范围，回到第一张
            const nextIndex = Math.min(currentImageIndex, newImages.length - 1);
            setCurrentImageIndex(nextIndex);
          }
        }, 400);
      } else {
        setMoveFeedback({ type: 'error', folderName: targetFolder.folder.name });
        notify.error('移动失败', result.error || '未知错误');
        setTimeout(() => {
          setMoveFeedback(null);
          setMovingTo(null);
        }, 1500);
      }
    } catch (error: any) {
      setMoveFeedback({ type: 'error', folderName: targetFolder.folder.name });
      notify.error('移动失败', error.message || '未知错误');
      setTimeout(() => {
        setMoveFeedback(null);
        setMovingTo(null);
      }, 1500);
    }
  }, [currentImage, movingTo, images, currentImageIndex, currentFolder, setImages, incrementTargetMoveCount, addToHistory, setCurrentImageIndex, setIsImageViewOpen, resetImageView]);

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isImageViewOpen) return;

      // 数字键 1-9 分类到对应文件夹
      const numKey = parseInt(e.key);
      if (numKey >= 1 && numKey <= 9 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        const target = targetFolders.find(tf => tf.shortcutKey === numKey);
        if (target) {
          moveToFolder(target);
        }
        return;
      }

      switch (e.key) {
        case 'Escape':
          handleClose();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          goToPrevious();
          break;
        case 'ArrowRight':
          e.preventDefault();
          goToNext();
          break;
        case '+':
        case '=':
          handleZoom(0.1);
          break;
        case '-':
          handleZoom(-0.1);
          break;
        case 'r':
        case 'R':
          handleRotate();
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isImageViewOpen, currentImageIndex, imageZoom, imageRotation, targetFolders, moveToFolder]);

  // 鼠标滚轮缩放
  const handleWheel = (e: WheelEvent) => {
    if (!isImageViewOpen) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    handleZoom(delta);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => container.removeEventListener('wheel', handleWheel);
    }
  }, [isImageViewOpen, imageZoom]);

  const handleClose = () => {
    setIsImageViewOpen(false);
    resetImageView();
  };

  const goToPrevious = () => {
    if (images.length === 0) return;
    setCurrentImageIndex((currentImageIndex - 1 + images.length) % images.length);
  };

  const goToNext = () => {
    if (images.length === 0) return;
    setCurrentImageIndex((currentImageIndex + 1) % images.length);
  };

  const handleZoom = (delta: number) => {
    const newZoom = Math.max(0.1, Math.min(5, imageZoom + delta));
    setImageZoom(newZoom);
  };

  const handleRotate = () => {
    setImageRotation((imageRotation + 90) % 360);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    if (containerRef.current) {
      if (!isFullscreen) {
        containerRef.current.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    }
  };

  const resetView = () => {
    setImageZoom(1);
    setImageRotation(0);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (imageZoom <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  if (!isImageViewOpen || !currentImage) return null;

  return (
    <div className="fixed inset-0 bg-black/92 z-50 flex flex-col animate-fadeIn">
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between px-4 py-2 bg-black/60 backdrop-blur-sm z-10">
        <div className="flex items-center gap-3">
          <span className="text-white text-sm font-medium">
            {currentImageIndex + 1} / {images.length}
          </span>
          <span className="text-white/60 text-sm truncate max-w-md" title={currentImage.path}>
            {currentImage.path}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button onClick={() => handleZoom(-0.2)} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors" title="缩小">
            <ZoomOut size={18} />
          </button>
          <span className="text-white/70 text-xs w-12 text-center">{Math.round(imageZoom * 100)}%</span>
          <button onClick={() => handleZoom(0.2)} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors" title="放大">
            <ZoomIn size={18} />
          </button>
          <div className="w-px h-5 bg-white/20 mx-1" />
          <button onClick={handleRotate} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors" title="旋转 (R)">
            <RotateCw size={18} />
          </button>
          <button onClick={resetView} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded text-xs transition-colors" title="重置">重置</button>
          <button onClick={toggleFullscreen} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors" title="全屏 (F)">
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
          <button onClick={handleClose} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors" title="关闭 (ESC)">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* 图片展示区域 */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden relative"
        style={{
          backgroundImage: `
            linear-gradient(45deg, #333 25%, transparent 25%),
            linear-gradient(-45deg, #333 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #333 75%),
            linear-gradient(-45deg, transparent 75%, #333 75%)
          `,
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          backgroundColor: '#1a1a1a',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* 移动反馈覆盖层 */}
        {moveFeedback && (
          <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
            <div className={`px-6 py-3 rounded-xl text-white text-lg font-bold backdrop-blur-md animate-fadeIn ${
              moveFeedback.type === 'success' ? 'bg-green-500/80' : 'bg-red-500/80'
            }`}>
              <div className="flex items-center gap-2">
                {moveFeedback.type === 'success' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
                <span>
                  {moveFeedback.type === 'success'
                    ? `已移至 "${moveFeedback.folderName}"`
                    : `移动失败`}
                </span>
              </div>
            </div>
          </div>
        )}

        <div
          className="relative select-none"
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${imageZoom}) rotate(${imageRotation}deg)`,
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            cursor: imageZoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
          }}
        >
          <img
            ref={imageRef}
            src={currentImage.url}
            alt={currentImage.name}
            className="max-w-[90vw] max-h-[75vh] object-contain"
            draggable={false}
            style={{ imageRendering: 'auto' }}
          />
        </div>

        {/* 左右导航 */}
        {images.length > 1 && (
          <>
            <button onClick={goToPrevious} className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-black/40 text-white rounded-full hover:bg-black/60 transition-colors z-10">
              <ChevronLeft size={28} />
            </button>
            <button onClick={goToNext} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-black/40 text-white rounded-full hover:bg-black/60 transition-colors z-10">
              <ChevronRight size={28} />
            </button>
          </>
        )}
      </div>

      {/* ====== 底部分类栏 ====== */}
      <div className="bg-black/70 backdrop-blur-md border-t border-white/10 px-4 py-3 z-10">
        {targetFolders.length === 0 ? (
          <div className="text-center text-white/40 text-sm py-1">
            请先在左侧面板添加目标文件夹，即可使用数字键 1-9 快速分类
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <div className="text-white/50 text-xs flex-shrink-0 mr-1">分类到:</div>
            {targetFolders.map((tf: TargetFolder) => (
              <button
                key={tf.id}
                onClick={() => moveToFolder(tf)}
                disabled={movingTo !== null}
                className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all flex-shrink-0 disabled:opacity-40 hover:scale-105 active:scale-95"
                style={{
                  backgroundColor: tf.color + '30',
                  border: `2px solid ${tf.color}60`,
                }}
                title={`按数字键 ${tf.shortcutKey} 移动到 "${tf.folder.name}"`}
              >
                <span
                  className="w-6 h-6 rounded flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: tf.color }}
                >
                  {tf.shortcutKey}
                </span>
                <span className="text-white text-sm font-medium max-w-[120px] truncate">
                  {tf.folder.name}
                </span>
                <MoveRight size={14} className="text-white/50" />
              </button>
            ))}
          </div>
        )}

        {/* 提示文字 */}
        {targetFolders.length > 0 && (
          <div className="flex items-center justify-between mt-2 text-white/35 text-xs">
            <div>
              按数字键 <span className="text-white/60 font-mono">1-{targetFolders.length}</span> 快速分类到对应文件夹
            </div>
            <div className="flex items-center gap-4">
              <span>← → 切换</span>
              <span>滚轮 缩放</span>
              <span>R 旋转</span>
              <span>ESC 关闭</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};