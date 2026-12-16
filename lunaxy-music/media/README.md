# Lunaxy Music · 宣传素材来源

- 应用基线：[Lunaxy Music V169 Stable](https://github.com/C666249/LunaxyMusic/commit/8dd2578d6560f8ca0a6c10637f4006bb7280a913)（1692）。
- 内容在 Android 16 模拟器中运行应用原生界面后采集。播放器和合并歌单视频用自制示例素材；首页和搜索图片使用实搜曲目及其原生界面中的唱片缩略图。不包含私人播放历史或第三方音频。
- 曲库示例用于展示界面、交互和本地歌单合并；不代表这些演示曲目实际存在于第三方平台，也不作为真实在线资源的命中率证明。
- 宣传页的背景、唱片和手机边框为网页排版；手机屏幕内为模拟器截图或录屏。
- 本次没有发新 APK、修改播放链或改变 Stable 签名。

## 原始采集

| 文件 | 采集内容 | 来源 |
|---|---|---|
| `hero.mp4`、`player.webp` | Mini 和播放详情双向共享元素实录及截图。两段实录拼接，模拟器动画时长倍率为 2，方便观察；无声。该采集的后续歌单选中测试未通过，不影响已录到的播放转场。 | [Android 16 CI](https://github.com/C666249/LunaxyMusic/actions/runs/49862194204) |
| `glass-detail.webp` | 从 Mini 与找音源胶囊截图裁取局部，无重绘。 | [Android 16 CI](https://github.com/C666249/LunaxyMusic/actions/runs/49861150535) |
| `search.webp` | 由 App 原生界面显示四个平台；没有模拟或声称真实联机结果。 | [Android 16 CI](https://github.com/C666249/LunaxyMusic/actions/runs/49863329557) |
| `playlists.webp`、`merge.mp4` | 真正操作两份示例歌单。写入后读取到 2 首不同歌曲，原来的两个歌单都在。 | [Android 16 CI](https://github.com/C666249/LunaxyMusic/actions/runs/49863329557) |

## 实搜补拍

[独立 Android 16 实搜采集](https://github.com/C666249/LunaxyMusic/actions/runs/49867069764)在 V169 实际查到陶喆《小镇姑娘》、孙燕姿《遇见》、周杰伦《晴天》和王力宏《落叶归根》。`search-live.webp` 和 `search-leaf.webp` 为小镇姑娘和落叶归根的实搜结果；`home-live.webp` 将实搜元数据放入演示设备的最近区以展示原生首页。首页肉眼可见《小镇姑娘》《遇见》《晴天》的不同唱片图。此次没有播放歌曲，也没有重新验收在线播放命中率。

正式 XM 图标来自 V169 Manifest 所指向的 `app/src/main/res/drawable-nodpi/icon_stardust.png`，只做网页大小缩放。

## 复验

打开页面检查手机及桌面宽度，点击“看真实动效”验证锚点、手动播放并核对 Mini 与全屏过渡，检查截图与正式下载链接。原始采集以 CI 工件为准。
