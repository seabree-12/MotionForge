# 现成素材单帧测试

这是一张固定镜头对照样片，不是动画或浏览器作品。Blender 5.3、Cycles、CPU、32 samples、1200×675；实际渲染并观察了 `asset-study.png`。场景 `asset-study.blend` 中已打包图像纹理。

## 实际使用的素材与来源

- 房屋：Mint 的 Medieval Timber Frame House，GLB 包含贴图，页面标注 CC0 1.0。https://mint.gg/free-3d-models/medieval-timber-frame-house
- 树：Mint 的 Golden Autumn Oak Tree，GLB 包含贴图，页面标注 CC0 1.0。https://mint.gg/free-3d-models/golden-autumn-oak-tree
- 信封表面：ambientCG 的 Paper006，1K 色彩与法线图，页面标注 CC0。https://ambientcg.com/view?id=Paper006

上述 Mint 素材由 Mint 生成，并非最初讨论的 Sketchfab 模型。场景使用上一轮局部样片的信封几何、水面、背景、相机和照明；不是完全由现成素材组成。另下载的 Cardboard001 此次没有用于画面。

## 重现

在当前目录使用 `/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 --python create_asset_study.py`。脚本依赖 `assets/` 和 `../blender-study/rebuild/sample-v2.blend`，并覆盖本目录的 `asset-study.blend` 与 `asset-study.png`。外部 GLB、纸材图片和 Blender 场景均保存在本目录。

## 局限

建筑较之前的程序房屋细致，但颜色和木构风格偏游戏化；树冠是整体团块而非参考图中可辨的纸叶，信封和背景仍较简单。素材混搭后的照明与统一风格需要进一步评估；未测试 Three.js、移动端、动画或最终单文件体积。
