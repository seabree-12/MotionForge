# 信封特写样片

这一版聚焦信封的轮廓、封口折片、纸面纤维和邮票。网页保留固定镜头，方便与参考图对照。

- `model/` 保存 Blender Python 建模源码。
- `app/src/assets/envelope.glb` 是网页读取的信封模型，包含所需的贴图。
- `app/src/main.ts` 控制固定镜头和布光，使用 Vite 将依赖与 GLB 打包。

在 `app/` 执行 `npm ci` 和 `npm run build`。从文件管理器打开 `app/dist/index.html` 查看特写。

## 重建模型

从仓库根目录运行下列命令。贴图脚本从已有的 [ambientCG Paper006](https://ambientcg.com/view?id=Paper006) 纸张素材生成色彩、法线和粗糙度贴图，并生成原创邮票印花。建模脚本将贴图打包进 Blender 源文件和 GLB。

```sh
uv run --no-project --with pillow --with numpy python projects/letter-journey/envelope-study/model/make_textures.py
/Applications/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 --python projects/letter-journey/envelope-study/model/build_envelope.py
```

GLB 的展示面朝 +Z，中心在原点附近。黄昏逆光由网页布置，纸边纤维用少量暖色自发光近似透光。

## 验证

Blender 5.3.0 成功导出 8 个网格和 4 张内嵌贴图，项目通过 TypeScript 检查和 Vite 构建。成品 HTML 为 8,356,660 字节。在 Chrome 158.0.8127.108 中把 HTML 单独复制到空目录，使用离线浏览上下文从 `file://` 打开。在 1440×900 和 390×844 视口下均成功渲染，未出现外部请求、页面错误或控制台错误。手机宽度使用桌面 Chrome 模拟。本页的画面见 `close-up.png`。
