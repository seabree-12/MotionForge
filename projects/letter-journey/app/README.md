# 信的旅程

约 50 秒的原创纸雕短片。场景、镜头与音效由同一套 TypeScript 和 Three.js 源码驱动。当前画面是分镜样片，可用来迭代动作、镜头和音乐。

## 开发和双输出

```sh
npm ci
npm run dev
npm run build:all
```

- `npm run build` 生成 `dist/index.html`。单独发送这个文件，在支持 WebGL 2 的浏览器中双击打开。影片由网页逐帧渲染，点击播放启用声音。
- `npm run render` 从已构建的 HTML 采样画面和同一乐谱生成的音轨，输出 `dist/letter-journey.mp4`。默认 1280 × 720、30 fps，需要本机 Chrome 和 FFmpeg。
- `npm run build:all` 在同一次构建中生成两种格式。迭代时可用 `npm run render -- --width 640 --height 360 --fps 12` 导出较快的审样视频。

## 迭代入口

`src/main.ts` 管理场景、镜头和动作，`src/audio.ts` 管理钢琴旋律，`src/timeline.ts` 定义片长与信封的路径关键帧。网页播放使用连续时间，导出器按固定帧率将采样时间传给同一个渲染入口。已确认的新版纸雕河岸仍在 `../riverside-study/` 中，可作为实时场景的视觉基准。

## 已验证

- 构建产出独立 HTML。Chrome 158 从只含这一个文件的临时目录断网打开，播放、暂停、继续及静音均可用。桌面和模拟手机视口均可播放。
- 视频导出成 1280 × 720、30 fps 的 H.264/AAC MP4，共 1,500 帧，音画轨道均为 50 秒。
- 固定时间点的 PNG 确实随镜头变化，同一时间重复采样像素一致。

## 立体河段和接信结尾

20–50 秒用透视相机拍摄导入的河岸 GLB。信封穿过石拱、掠水后飞向右岸开窗，双手约 44.6 秒接信并带着信轻轻下沉。三个轴的飞行轨迹、动态倒影和接信动作由同一条播放时间控制。前 20 秒沿用简化分镜。调整河段时编辑 `src/riverside.ts`，修改 Blender 建筑或植被后，从仓库根目录重新导出模型，再运行 `npm run build:all`。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 --python projects/letter-journey/riverside-study/export_realtime.py
```
