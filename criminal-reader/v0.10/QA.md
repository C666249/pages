# 刑诉原书阅读器 V0.10 · 翻页验证记录

V0.10 以归档的 [V0.7](../v0.7/) 为基线。默认入口保留 V0.7；V0.8 和 V0.9 不修改。V0.9 的 `curlGeometry(w,p,x)` 不使用手指 Y 坐标，而且在手指离开后才启动预设时长的动画，无法表达上、下角方向不同的折痕和连续跟手。

V0.10 让手势决定折线，并将 PDF 当前页的纹理映射到可弯曲网格；翻起的区域显示同一张纸的浅白背面，下面则是相邻页的真实 PDF 渲染。WebGL 和 Canvas 2D 后备渲染使用同一几何模型。正常释放从松手形状续播，不重置到起点。动画预览有像素上限，阅读时仍用原 PDF.js 高清渲染，不改写 PDF。相邻预渲染最多缓存两页。沿用 `criminal-reader-v1`、章节目录和知图通信。

## 技术取舍

- [StPageFlip @ ab30ecc](https://github.com/Nodlik/StPageFlip/tree/ab30ecc1d9f6d98de1a99b8e296469382f41c120)，MIT：其图片页的旋转与裁切成本较低，但不直接提供此处需要的连续曲面，也不引入其通用翻书触摸接管。
- [Turn.js 3 @ 08c1f65](https://github.com/blasten/turn.js/tree/08c1f6599a1412b145c7bf645a1f28c14db12742)：仓库的许可证有个人、非商业限制；这里不引入代码。
- [InvertedPageCurl @ fb93ad3](https://github.com/gl-transitions/gl-transitions/blob/fb93ad347452b5050dfac660ec5a60fe8b3977bf/transitions/InvertedPageCurl.glsl)，BSD-3-Clause：参考圆柱卷曲如何处理纹理，不沿用固定角度和只接收播放进度的接口。
- [harism/android-pagecurl @ 7a2c8f1](https://github.com/harism/android-pagecurl/tree/7a2c8f152bb4f1b0de3b1aa72b3cb79e1fe8e3bd) 与 [eschao/android-PageFlip @ 6c361e0](https://github.com/eschao/android-PageFlip/tree/6c361e0932c80c360fdf5f7de06963031e8c26d2)，Apache-2.0：参考折轴、圆柱形变、纸张正反面与动态投影的组织方式。这里的 Web 渲染器独立实现，不依赖上述库。

## 发布前实际验收

- Chromium 158、390×844、模拟触摸、SwiftShader WebGL；实跑固定版 PDF.js 4.10.38。小型用例使用 30 页合成 PDF（不同颜色、文字、图形和表格）。验证上、下角和侧边跟手、回翻、取消、按钮连续翻页、反向中断和减少动态效果。
- 独立浏览器套件 26 项断言通过：覆盖双指缩放与翻页互斥、放大后平移、沉浸模式、目录和知图返回、PDF 文本搜索，以及 V0.7 和 V0.10 之间的书签和阅读进度互读。视口矩阵另验证竖屏、横屏和桌面。
- 关闭 WebGL 验证了 Canvas 2D 后备路径。另有 [冷加载回归脚本](./test/cold_decode.py)，真实 PDF.js 通过测试代理延迟相邻页；验证等待不改页、解锁完成、取消、失败提示及放弃等待后跳页不被旧结果覆盖。
- 用 260 页、672,858,820 字节的合成扫图 PDF 验证导入、分块和 30 次翻页/远跳；采样时停稳后只有一个显示画布，无白屏、无整本 Blob 的一次性 `arrayBuffer`。这是 Chromium 模拟的有限压力测试，不是长时无泄漏证明。
- 未使用用户原书；未测试实体 Android/iPhone 的 GPU、触屏体验或长期内存。示例录屏是活动画面，不是人为制作的动画。

版本执行文件 SHA-256：

- `index.html`: `73ef2387d097604d1ab486441cd9082cb64c9714e37dad007babd933908511c1`
- `page-curl.js`: `233da4ab372cb4fadd7c6ef7835a36db9eda99b88857f8d964c0f3bddd7985a9`
