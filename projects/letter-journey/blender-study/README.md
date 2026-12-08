# Blender 固定镜头样片

`scene.blend` 是可编辑的三维场景，`frame.png` 是 Blender 渲染的 1200×675 静帧，`create_scene.py` 是场景生成脚本。运行环境为 Blender 5.3；渲染使用 Cycles 默认 CPU 和 24 个采样。素材、纹理及几何均在脚本中程序生成。

从本目录重新生成场景并渲染：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python create_scene.py
```

该命令会覆盖同目录的 `scene.blend` 和 `frame.png`。本图仍为简化的低多边形纸雕探索，建筑、桥、树木和光照与参考图有明显差距；尚未实现动画或浏览器交付。

## 第二版静帧

`scene-v2.blend` 和 `frame-v2.png` 是保留第一版后新增的版本，生成脚本为 `create_scene_v2.py`。该版本添加窗户、阳台、屋瓦、树叶、灯笼和水面反射，使用 48 采样。重新生成：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python create_scene_v2.py
```

生成会覆盖第二版文件。相较参考图，画面仍偏几何化，建筑、桥、天空及纸张细节尚有明显差距；没有制作动画或浏览器版本。

## 第三版静帧

`scene-v3.blend`、`frame-v3.png` 和 `create_scene_v3.py` 是新的构图试作，保留了前两版。V3 改为偏右岸机位、左中景桥与左上枝叶，增加层叠霞云并降低水面高光。通过下面命令可重建并覆盖 V3 文件：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python create_scene_v3.py
```

场景仍是程序化几何纸雕：建筑和信封相对规则、枝叶与云层较简化，距离参考图的细节和自然光影仍有差距。

## 第四版静帧

`scene-v4.blend`、`frame-v4.png` 和 `create_scene_v4.py` 在原版基础上增加了拱窗、石角、藤蔓、邮票和纸边细节，并调整树冠及天空。它仍是简化的程序化三维微缩场景，未达到参考图复杂自然光照和细节。重新生成会覆盖 V4：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python create_scene_v4.py
```
