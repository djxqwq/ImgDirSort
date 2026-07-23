# 图片分类工具

基于浏览器本地文件系统的图片分类应用：选择源文件夹加载图片，用数字键或批量操作把图片移动到目标文件夹。

## 功能特性

### 文件夹与读图
- 选择源文件夹，**递归读取所有子文件夹**中的图片
- 最多添加 9 个目标文件夹，绑定数字快捷键 1–9
- 界面展示相对路径，便于区分不同子目录下的同名文件

### 图片展示
- 支持 JPG、PNG、GIF、WebP、BMP、TIFF、SVG 等常见格式
- 网格 / 列表视图切换
- 懒加载缩略图
- 按文件名或路径搜索

### 大图查看与快速分类
- 滚轮缩放、拖拽平移、旋转、全屏
- 左右键切换图片
- **按数字键 1–9** 直接移动到对应目标文件夹，并自动跳到下一张

### 批量移动
- 多选后一键移动到选定目标文件夹
- 实时进度与结果反馈
- **重名自动另存**：目标已有同名文件时，按 Windows 风格保存为 `photo (1).jpg`、`photo (2).jpg`…，不会覆盖、也不会因重名失败

### 撤销
- 支持撤销最近的移动操作，将文件移回源文件夹
- 移回时若源目录重名，同样自动改名保存

## 技术栈

- React 18 + TypeScript
- Vite 5
- Zustand
- Tailwind CSS
- Lucide React
- [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API)（需 Chrome / Edge 等）

## 安装与运行

### 环境要求
- Node.js 16+
- Chrome 86+ 或 Edge 86+（需支持 File System Access API）

### 安装依赖
```bash
npm install
```

### 开发
```bash
npm run dev
```

也可双击运行 `启动.bat`。

### 构建与预览
```bash
npm run build
npm run preview
```

## 使用说明

1. **选择源文件夹**  
   点击「选择文件夹」，应用会加载该目录及其子目录下的全部图片。

2. **添加目标文件夹**  
   在左侧添加分类用的目标文件夹（最多 9 个），每个对应数字键 1–9。

3. **单张快速分类**  
   点击图片进入大图模式，按数字键即可移入对应文件夹。

4. **批量分类**  
   勾选多张图片 → 在批量操作区选择目标 → 点击移动。

5. **撤销**  
   在「撤销移动」面板中可把最近移动的文件移回源文件夹。

## 快捷键（大图模式）

| 按键 | 作用 |
|------|------|
| `1`–`9` | 移动到对应目标文件夹 |
| `←` / `→` | 上一张 / 下一张 |
| `+` / `-` | 放大 / 缩小 |
| `R` | 旋转 |
| `F` | 全屏 |
| `ESC` | 关闭大图 |

## 重名规则

- **读入**：不同子目录下可有同名文件，列表用相对路径区分。
- **移动到目标**：若目标已存在同名文件，自动改为 `原名 (n).扩展名` 后写入，再删除源文件。
- **不覆盖**已有文件；移动时**不会**在目标下重建源目录树（目标侧保持扁平）。

## 浏览器兼容性

| 浏览器 | 支持 |
|--------|------|
| Chrome 86+ | ✅ |
| Edge 86+ | ✅ |
| Opera 72+ | ✅ |
| Firefox / Safari | ❌ 暂不支持 File System Access API |

## 注意事项

1. 首次选择文件夹时需在浏览器中授权访问。
2. 移动是「复制到目标 + 删除源文件」，不是单纯复制；可用撤销面板移回。
3. 请使用支持 File System Access API 的 Chromium 系浏览器。

## 项目结构

```
图片分类/
├── src/
│   ├── components/
│   │   ├── ActionPanel.tsx      # 批量移动
│   │   ├── FolderSelector.tsx   # 源/目标文件夹选择
│   │   ├── ImageGrid.tsx        # 网格/列表
│   │   ├── ImageViewer.tsx      # 大图 + 数字键分类
│   │   ├── HistoryPanel.tsx     # 撤销移动
│   │   └── NotificationPanel.tsx
│   ├── services/
│   │   ├── fileSystemService.ts # 读目录、移动、重名处理
│   │   └── notificationService.ts
│   ├── App.tsx
│   ├── store.ts
│   ├── types.ts
│   └── index.css
├── package.json
├── vite.config.ts
└── 启动.bat
```

## 许可证

MIT License
