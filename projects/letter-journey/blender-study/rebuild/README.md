# 局部固定镜头重建样片

这一实验以独立 Blender 脚本重建一栋建筑、一段树枝和信封，研究参考图的纸雕质感；不是完整短片或浏览器交付。它使用弯曲纸面、分层窗户和曲线树枝，而不是在旧场景上继续叠加装饰。

- `create_sample.py`：可重建场景的 Blender Python 脚本。
- `sample.blend`：可编辑场景。
- `sample.png`：Blender 5.3 Cycles CPU、32 采样的 1200 × 675 静帧。

在本目录运行 `/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python create_sample.py`，会覆盖同目录的场景和渲染图。

该样片只是探索：与参考图的成熟纸雕质感仍有明显差距，尤其是建筑平整重复、树干过于光滑、信封的折叠与暖光不足。尚未进行独立灰模确认、浏览器导出、动画或真实设备性能测试。

`sample-v2.blend` / `sample-v2.png` 是保留首版后的第二轮尝试，生成脚本为 `create_sample_v2.py`。增加了河岸基座、封闭山墙、木梁与藤叶，调整枝叶分布和邮票。仍是简化模型：树干、纸张和建筑距参考图差距明显；尚未实现或验证浏览器动画。
