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
 * 解析目标目录中不冲突的文件名（Windows 风格：name (n).ext）
 */
export async function resolveUniqueFileName(
  dir: FileSystemDirectoryHandle,
  desired: string
): Promise<string> {
  const dot = desired.lastIndexOf('.');
  const base = dot > 0 ? desired.slice(0, dot) : desired;
  const ext = dot > 0 ? desired.slice(dot) : '';
  let candidate = desired;
  let n = 1;

  while (true) {
    try {
      await dir.getFileHandle(candidate);
      candidate = `${base} (${n})${ext}`;
      n++;
    } catch (error: any) {
      if (error.name === 'NotFoundError') {
        return candidate;
      }
      throw error;
    }
  }
}

/**
 * 递归收集目录树中的图片
 */
async function collectImages(
  dir: FileSystemDirectoryHandle,
  relativePath: string,
  rootName: string,
  out: ImageFile[]
): Promise<void> {
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory') {
      const nextRel = relativePath ? `${relativePath}/${name}` : name;
      await collectImages(handle as FileSystemDirectoryHandle, nextRel, rootName, out);
    } else if (handle.kind === 'file') {
      try {
        const file = await (handle as FileSystemFileHandle).getFile();

        if (SUPPORTED_IMAGE_FORMATS.includes(file.type)) {
          const rel = relativePath ? `${relativePath}/${file.name}` : file.name;
          const url = URL.createObjectURL(file);

          out.push({
            id: `${rootName}-${rel}-${file.lastModified}`,
            name: file.name,
            path: `${rootName}/${rel}`,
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
}

/**
 * 读取文件夹中的图片（含所有子文件夹）
 */
export async function readImagesFromFolder(folderHandle: FolderHandle): Promise<ImageFile[]> {
  try {
    const images: ImageFile[] = [];
    await collectImages(folderHandle.handle, '', folderHandle.name, images);
    return images.sort((a, b) => b.lastModified - a.lastModified);
  } catch (error) {
    console.error('读取图片失败:', error);
    throw error;
  }
}

/**
 * 移动单张图片到目标文件夹（重名时自动改名保存）
 */
export async function moveSingleImage(
  image: ImageFile,
  targetFolder: FolderHandle
): Promise<{
  success: boolean;
  error?: string;
  newHandle?: FileSystemFileHandle;
  finalName?: string;
  renamed?: boolean;
}> {
  try {
    if (!image.handle) {
      throw new Error('文件句柄无效');
    }

    const finalName = await resolveUniqueFileName(targetFolder.handle, image.name);
    const renamed = finalName !== image.name;

    const file = await image.handle.getFile();
    const fileData = await file.arrayBuffer();

    const newFileHandle = await targetFolder.handle.getFileHandle(finalName, { create: true });
    const writable = await newFileHandle.createWritable();
    await writable.write(fileData);
    await writable.close();

    await image.handle.remove();
    return { success: true, newHandle: newFileHandle, finalName, renamed };
  } catch (error: any) {
    console.error(`移动图片 ${image.name} 失败:`, error);
    return { success: false, error: error.message || '移动失败' };
  }
}

/**
 * 移动图片到目标文件夹（重名时自动改名保存）
 */
export async function moveImages(
  images: ImageFile[],
  targetFolder: FolderHandle,
  onProgress?: (current: number, total: number) => void
): Promise<{
  success: ImageFile[];
  failed: Array<{ image: ImageFile; error: string }>;
  renamed: Array<{ originalName: string; finalName: string }>;
}> {
  const success: ImageFile[] = [];
  const failed: Array<{ image: ImageFile; error: string }> = [];
  const renamed: Array<{ originalName: string; finalName: string }> = [];

  for (let i = 0; i < images.length; i++) {
    const image = images[i];

    try {
      if (!image.handle) {
        throw new Error('文件句柄无效');
      }

      const finalName = await resolveUniqueFileName(targetFolder.handle, image.name);

      const file = await image.handle.getFile();
      const fileData = await file.arrayBuffer();

      const newFileHandle = await targetFolder.handle.getFileHandle(finalName, {
        create: true,
      });

      const writable = await newFileHandle.createWritable();
      await writable.write(fileData);
      await writable.close();

      await image.handle.remove();

      if (finalName !== image.name) {
        renamed.push({ originalName: image.name, finalName });
      }

      image.name = finalName;
      image.handle = newFileHandle;
      success.push(image);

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

  return { success, failed, renamed };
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
