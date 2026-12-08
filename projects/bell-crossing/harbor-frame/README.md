# 《潮汐钟》无人港口静帧

打开 `bell-crossing-harbor.png` 观看静帧，或在支持 WebGL 2 的浏览器中打开 `dist/index.html` 重新渲染。画面是木浮车离开半淹石槽，红绳经滑轮拉动钟旁敲击臂的定帧。

从本目录运行 `npm ci` 和 `python3 tools/build.py`。Python 调用 TypeScript 类型检查、Vite 单文件构建以及 Chrome 取帧。可用 `BELL_CHROME` 指定 Chrome 路径。用 `--preview` 可在被忽略的 `.scratch/` 生成内部预览。

Three.js 实时构建石槽、浮车、港口、钟架和绳索，材质细节由程序生成。水面用镜像相机渲染实际场景，再扰动投影形成波纹。第二次采样从当前机位读取无水画面的颜色和深度，按光在水下的行程衰减颜色。两个水面采样均发生在浏览器内。无外部模型、图像、Blender 文件或动画时间轴。

实测 Chrome 158.0.8127.108 / WebGL 2。独立 HTML 复制到空目录后以 `file://` 离线打开，控制台错误和外部 HTTP 请求均为零。1440×810 PNG 连续重绘逐字节一致，390 px 窄屏无横向溢出。场景计 655 个网格。

- PNG 1,266,332 字节，SHA-256 `ffa8a59e86a40a5bf0f397b96c2af5dbbdeab0c97d1848a60d10ac9547a4bd81`
- HTML 526,189 字节，SHA-256 `8f86de20587a274ec8b9222a10f5c159fadbf744228b47d4c6e9b138847dd260`
