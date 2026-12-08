# 《信的旅程》河畔纸雕静帧

沿用已确认的河畔机位和新信封。左岸替换前景树和一株中景树，右岸替换三栋近景房屋，河道加入两座石桥并重建水面。远处屋列和岸线沿用上一版，薄雾略减以保留石材和屋瓦的明暗。

`tree.py`、`houses.py`、`bridge.py` 和 `water.py` 分别生成各部分。合成脚本加载项目现有的河畔场景及信封 GLB。

从仓库根目录运行。

```sh
PYTHONDONTWRITEBYTECODE=1 /Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 --python projects/letter-journey/riverside-study/render.py
```

输出 `riverside.blend` 和 `riverside.png`。设置 `RIVERSIDE_DRAFT=1` 可生成 60% 分辨率的草图。
