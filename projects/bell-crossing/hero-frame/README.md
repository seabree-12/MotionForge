# 《潮汐钟》抓绳定帧

`bell-crossing.png` 是在 Blender Cycles 中渲染的独立 3D 静帧。它对应故事中约 8.9 秒的抓绳动作。学徒的头、眼皮、表情、手指、衣料、木车、绳索和港口均由本目录的原创几何与材质构建。文件中保留摄像机、灯光、角色造型与握绳姿势。

用 Blender 5.3 打开 `bell-crossing.blend` 后可从已设好的机位重渲。也可从本目录运行：

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b -t 8 --python create.py
```

最终设置为 1440×810、72 采样、Cycles 去噪。加 `BELL_PREVIEW=1` 可在本地忽略的 `.scratch/` 生成低采样预览。该静帧用于审查造型、材质、光照与姿势。
