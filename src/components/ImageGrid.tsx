import React, { useState, useRef, useEffect } from 'react';
import { Grid, List, Search, Check, ZoomIn } from 'lucide-react';
import { useAppStore } from '../store';
import { formatFileSize, formatDate } from '../services/fileSystemService';
import type { ImageFile } from '../types';

interface ImageGridProps {
  onImageClick: (image: ImageFile, index: number) => void;
}

export const ImageGrid: React.FC<ImageGridProps> = ({ onImageClick }) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredImage, setHoveredImage] = useState<string | null>(null);
  
  const {
    images,
    selectedImages,
    setSelectedImages,
    addToHistory
  } = useAppStore();

  // 过滤图片（按文件名或相对路径）
  const filteredImages = images.filter(image => {
    const q = searchTerm.toLowerCase();
    return (
      image.name.toLowerCase().includes(q) ||
      image.path.toLowerCase().includes(q)
    );
  });

  // 选择/取消选择图片
  const toggleImageSelection = (e: React.MouseEvent, image: ImageFile) => {
    e.stopPropagation();
    
    const isSelected = selectedImages.some(img => img.id === image.id);
    let newSelectedImages: ImageFile[];
    
    if (isSelected) {
      newSelectedImages = selectedImages.filter(img => img.id !== image.id);
      addToHistory({
        type: 'unselect',
        images: [image],
        sourceFolder: null,
        targetFolder: null
      });
    } else {
      newSelectedImages = [...selectedImages, image];
      addToHistory({
        type: 'select',
        images: [image],
        sourceFolder: null,
        targetFolder: null
      });
    }
    
    setSelectedImages(newSelectedImages);
  };

  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedImages.length === filteredImages.length) {
      setSelectedImages([]);
    } else {
      setSelectedImages(filteredImages);
    }
  };

  // 懒加载图片
  const ImageItem = ({ image, index }: { image: ImageFile; index: number }) => {
    const imgRef = useRef<HTMLImageElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
          }
        },
        { threshold: 0.1 }
      );

      if (imgRef.current) {
        observer.observe(imgRef.current);
      }

      return () => observer.disconnect();
    }, []);

    return (
      <div
        ref={imgRef}
        className={`image-item relative group cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
          selectedImages.some(img => img.id === image.id)
            ? 'border-blue-500 ring-2 ring-blue-200'
            : 'border-transparent hover:border-blue-300'
        } ${viewMode === 'list' ? 'flex items-center p-2' : ''}`}
        onClick={() => onImageClick(image, index)}
        onMouseEnter={() => setHoveredImage(image.id)}
        onMouseLeave={() => setHoveredImage(null)}
      >
        {/* 选择复选框 */}
        <div
          className={`absolute top-2 left-2 z-10 w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${
            selectedImages.some(img => img.id === image.id)
              ? 'bg-blue-500 border-blue-500'
              : 'bg-white/80 border-gray-300'
          }`}
          onClick={(e) => toggleImageSelection(e, image)}
        >
          {selectedImages.some(img => img.id === image.id) && (
            <Check size={14} className="text-white" />
          )}
        </div>

        {/* 图片 */}
        {isVisible ? (
          <>
            {viewMode === 'grid' ? (
              <div className="aspect-square w-full bg-gray-100">
                <img
                  src={image.url}
                  alt={image.name}
                  className={`w-full h-full object-cover transition-transform duration-300 ${
                    hoveredImage === image.id ? 'scale-105' : 'scale-100'
                  }`}
                  onLoad={() => setIsLoaded(true)}
                  loading="lazy"
                />
              </div>
            ) : (
              <div className="w-20 h-20 bg-gray-100 rounded flex-shrink-0">
                <img
                  src={image.url}
                  alt={image.name}
                  className="w-full h-full object-cover"
                  onLoad={() => setIsLoaded(true)}
                  loading="lazy"
                />
              </div>
            )}
          </>
        ) : (
          <div className={`${viewMode === 'grid' ? 'aspect-square' : 'w-20 h-20'} bg-gray-100 flex items-center justify-center`}>
            <div className="animate-pulse w-8 h-8 bg-gray-200 rounded"></div>
          </div>
        )}

        {/* 悬停信息 */}
        {viewMode === 'grid' && (
          <div className={`absolute inset-0 bg-gradient-to-t from-black/70 to-transparent transition-opacity ${
            hoveredImage === image.id ? 'opacity-100' : 'opacity-0'
          } flex flex-col justify-end p-3`}>
            <div className="text-white text-sm font-medium truncate">{image.name}</div>
            <div className="text-white/60 text-xs truncate" title={image.path}>{image.path}</div>
            <div className="text-white/70 text-xs">
              {formatFileSize(image.size)}
            </div>
          </div>
        )}

        {/* 列表视图显示更多信息 */}
        {viewMode === 'list' && (
          <div className="flex-1 min-w-0 ml-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-gray-900 truncate">{image.name}</div>
              <div className="text-xs text-gray-500 ml-2">{formatFileSize(image.size)}</div>
            </div>
            <div className="text-xs text-gray-500 mt-1 truncate" title={image.path}>
              {image.path}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {formatDate(image.lastModified)}
            </div>
          </div>
        )}

        {/* 放大图标 */}
        {hoveredImage === image.id && (
          <div className="absolute top-2 right-2 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <ZoomIn size={16} className="text-gray-700" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      {/* 工具栏 */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedImages.length === filteredImages.length && filteredImages.length > 0}
                onChange={toggleSelectAll}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span>全选</span>
            </label>
            {selectedImages.length > 0 && (
              <span className="text-sm text-blue-600 font-medium">
                已选择 {selectedImages.length} 张
              </span>
            )}
          </div>
          
          <div className="h-6 w-px bg-gray-300"></div>
          
          <div className="text-sm text-gray-700">
            共 {images.length} 张图片
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* 搜索框 */}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="搜索图片..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>

          {/* 视图切换 */}
          <div className="flex items-center border border-gray-300 rounded-md overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 transition-colors ${
                viewMode === 'grid' ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-gray-600'
              }`}
              title="网格视图"
            >
              <Grid size={18} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 transition-colors ${
                viewMode === 'list' ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-gray-600'
              }`}
              title="列表视图"
            >
              <List size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* 图片展示区 */}
      {images.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <div className="text-6xl mb-4">📷</div>
          <p className="text-lg">还没有图片</p>
          <p className="text-sm">请先选择一个文件夹来加载图片</p>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <p>没有找到匹配的图片</p>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
              : 'space-y-2'
          }
        >
          {filteredImages.map((image, index) => (
            <ImageItem key={image.id} image={image} index={index} />
          ))}
        </div>
      )}
    </div>
  );
};