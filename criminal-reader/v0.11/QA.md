# V0.11 · 跟手翻页与快速连续翻页

- 在原版纸张网格上反算纸边的屏幕位移；按住时，当前位移直接决定卷曲形态，没有补间自动追赶，也不会自己翻下一页。松手保留 V0.10 的轻扫阈值和慢拖取消。
- 每次有效轻扫单独入队，正反顺序不合并；下一次拨页会缩短上一张落纸阶段。一张接一张完成，每张仍从实际相邻 PDF 页取纹理。合适时可在下一次松手前把卷曲控制接给正在拖的手指。
- 小范围优先预读，不扫整本。已导入教材仍使用原来的 IndexedDB，同源固定入口和归档共用原有书签及阅读位置。V0.10 历史目录字节不变。
- 无法解码的页不会伪装成已成功翻过；系统减少动态效果时走即时导航。

## 可复现测试

Python Playwright、ReportLab、Chromium；传入 PDF.js 4.10.38 的 build 目录和 Chromium 可执行文件：

```sh
python criminal-reader/v0.11/test/rapid_turn.py /path/to/pdfjs-build /path/to/chromium
python criminal-reader/v0.11/test/cold_decode.py /path/to/pdfjs-build /path/to/chromium
```

使用真正的 PDF.js 和合成 30 页 PDF。重点检查保持/回拖、短扫连续十次、逐张卷曲、反向次序、放大不误翻、刷新后恢复、历史/新归档。测试不等同于 Android 或 iOS 物理设备的帧率测量。
