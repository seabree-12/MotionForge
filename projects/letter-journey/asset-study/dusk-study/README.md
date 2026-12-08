# 《信的旅程》河畔黄昏静帧

这张 Blender 静帧以同目录的 dusk.blend 为成片场景。并排对照图左侧为上一版 asset-study.png，右侧为本次 dusk.png。两版沿用同一套房屋、树木和信封素材。新版重排了机位、石岸、桥、屋列和远山，因此对照反映的是完整镜头的变化。

低角度暖色主光、可见太阳和水面的天空反射共用方向。冷色环境光为阴影保留细节，岸边灯在水上形成局部暖色反光。此试验基于 Blender 5.3 和 Cycles CPU，输出 1440 × 810。

场景已打包纹理。若要从上一版重新生成，在本目录运行：

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 --python render_dusk.py
```

脚本读取上一级的 asset-study.blend，写入本目录的 dusk.blend 和 dusk.png。素材署名和来源见上一级的制作说明。
