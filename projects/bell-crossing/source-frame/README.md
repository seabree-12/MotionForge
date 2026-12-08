# 《潮汐钟》纯源码抓绳静帧

`bell-crossing-source.png` 是 Chrome 从离线单文件 `dist/index.html` 实际渲染并抓取的 1440×810 PNG。双击 HTML 可由浏览器重新生成画面，需要 WebGL 2。

从此目录运行 `npm ci`，然后运行 `python3 tools/build.py`。Python 调度 TypeScript 类型检查、Vite 单文件构建和 Playwright Chrome 取帧。Chrome 路径不同时可设置 `BELL_CHROME`。加 `--preview` 生成本地预览。以 `npm run dev` 启动 Vite 开发服务器。

`src/apprentice.ts` 定义学徒姿态、眼睑、衣褶和绕绳手指。`src/kit.ts` 用隐式场和四面体网格化生成连续脸部，用放样曲线生成布料和手指。材质以着色器生成颜色和细节。`src/harbor.ts` 生成港口、波纹、木车和多股红绳。`src/depth-look.ts` 利用场景深度分离远景柔化与清晰的人物轮廓。场景中几何和材质实时生成，无 Blender 文件或导出件、外载素材或参考项目代码。

已用 Chrome 158.0.8127.108 / WebGL 2 重新打开复制到空临时目录的 HTML。无外部请求或控制台错误，同一机位连续重绘所得 PNG 相同，390 px 窄视口无横向溢出。渲染画面有 394 个网格。

- PNG 1,336,085 字节，SHA-256 `5d015cff675b5db5929471864a554749341ba8a23f7471c55cb660ee949ed792`
- HTML 522,906 字节，SHA-256 `48f386eb1460d88017919e33faa7f4294dc2c918068fe2962d07d050b768f065`

此静帧用于确认人物、握持、光照与景深；没有动画或声音时间轴。
