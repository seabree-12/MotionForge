# 水银涟漪

将鼠标移到金属球上，或在触屏设备上滑动球体，观察柔和扩散的涟漪。需要支持 WebGL 的浏览器。

## 交付

`dist/index.html` 是自包含文件，可以单独复制、离线打开和分享。该文件由构建生成，不需要附带 `node_modules` 或其他资源。

## 开发

需要 Node.js 和 npm。在本目录运行：

```sh
npm ci
npm run dev
npm run typecheck
npm run build
```

构建将 TypeScript、Three.js、样式与程序生成的摄影棚环境打包进单个 HTML。`npm run build` 同时执行 TypeScript 类型检查。

已执行 `npm run build`：类型检查与单文件构建通过。实际浏览器、离线与交互测试由项目评审记录报告。
