import type { ImageFile, FolderHandle } from '../types';

// 支持的图片格式
const SUPPORTED_IMAGE_FORMATS = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/tiff'
];

/**
 * 选择文件夹
 */
export async function selectFolder(): Promise<FolderHandle | null> {
  try {
    if (!('showDirectoryPicker' in window)) {
      throw new Error('您的浏览器不支持文件系统API，请使用Chrome、Edge等现代浏览器');
    }
    
    const handle = await (window as any).showDirectoryPicker();
    return {
      name: handle.name,
      handle,
      path: handle.name
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return null;
    }
    console.error('选择文件夹失败:', error);
    throw error;
  }
}

/**
 * 读取文件夹中的图片
 */
export async function readImagesFromFolder(folderHandle: FolderHandle): Promise<ImageFile[]> {
  try {
    const images: ImageFile[] = [];
    
    for await (const [name, handle] of folderHandle.handle.entries()) {
      if (handle.kind === 'file') {
        try {
          const file = await handle.getFile();
          
          if (SUPPORTED_IMAGE_FORMATS.includes(file.type)) {
            const url = URL.createObjectURL(file);
            
            images.push({
              id: `${folderHandle.name}-${name}-${file.lastModified}`,
              name: file.name,
              path: `${folderHandle.name}/${file.name}`,
              url,
              size: file.size,
              type: file.type,
              lastModified: file.lastModified,
              handle: handle as FileSystemFileHandle
            });
          }
        } catch (error) {
          console.warn(`无法读取文件 ${name}:`, error);
        }
      }
    }
    
    // 按修改时间排序
    return images.sort((a, b) => b.lastModified - a.lastModified);
  } catch (error) {
    console.error('读取图片失败:', error);
    throw error;
  }
}

/**
 * 移动单张图片到目标文件夹
 */
export async function moveSingleImage(
  image: ImageFile,
  targetFolder: FolderHandle
): Promise<{ success: boolean; error?: string; newHandle?: FileSystemFileHandle }> {
  try {
    if (!image.handle) {
      throw new Error('文件句柄无效');
    }

    // 检查目标文件夹是否已存在同名文件
    try {
      await targetFolder.handle.getFileHandle(image.name);
      return { success: false, error: '目标文件夹中已存在同名文件' };
    } catch (error: any) {
      if (error.name !== 'NotFoundError') {
        throw error;
      }
    }

    const file = await image.handle.getFile();
    const fileData = await file.arrayBuffer();

    const newFileHandle = await targetFolder.handle.getFileHandle(image.name, { create: true });
    const writable = await newFileHandle.createWritable();
    await writable.write(fileData);
    await writable.close();

    await image.handle.remove();
    return { success: true, newHandle: newFileHandle };
  } catch (error: any) {
    console.error(`移动图片 ${image.name} 失败:`, error);
    return { success: false, error: error.message || '移动失败' };
  }
}

/**
 * 移动图片到目标文件夹
 */
export async function moveImages(
  images: ImageFile[],
  targetFolder: FolderHandle,
  onProgress?: (current: number, total: number) => void
): Promise<{ success: ImageFile[], failed: Array<{ image: ImageFile, error: string }> }> {
  const success: ImageFile[] = [];
  const failed: Array<{ image: ImageFile, error: string }> = [];
  
  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    
    try {
      if (!image.handle) {
        throw new Error('文件句柄无效');
      }
      
      // 检查目标文件夹是否已存在同名文件
      try {
        await targetFolder.handle.getFileHandle(image.name);
        throw new Error('目标文件夹中已存在同名文件');
      } catch (error: any) {
        if (error.name !== 'NotFoundError') {
          throw error;
        }
        // 文件不存在，可以继续移动
      }
      
      // 获取源文件内容
      const file = await image.handle.getFile();
      const fileData = await file.arrayBuffer();
      
      // 在目标文件夹创建新文件
      const newFileHandle = await targetFolder.handle.getFileHandle(image.name, {
        create: true,
      });
      
      const writable = await newFileHandle.createWritable();
      await writable.write(fileData);
      await writable.close();
      
      // 删除原文件
      await image.handle.remove();

      // 更新 handle 为目标文件夹中的新句柄
      image.handle = newFileHandle;
      success.push(image);
      
      // 更新进度
      if (onProgress) {
        onProgress(i + 1, images.length);
      }
      
    } catch (error: any) {
      console.error(`移动图片 ${image.name} 失败:`, error);
      failed.push({
        image,
        error: error.message || '移动失败'
      });
    }
  }
  
  return { success, failed };
}

/**
 * 检查浏览器是否支持文件系统API
 */
export function checkFileSystemSupport(): boolean {
  return 'showDirectoryPicker' in window;
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * 格式化日期
 */
export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}