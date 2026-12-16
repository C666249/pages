# Lunaxy Music · 宣传素材来源

- 应用基线：[Lunaxy Music V169 Stable](https://github.com/C666249/LunaxyMusic/commit/8dd2578d6560f8ca0a6c10637f4006bb7280a913)（1692）。
- 内容在 Android 16 模拟器中运行应用原生界面后采集。仅用示例歌曲、演示歌单和自制封面，不包含私人曲库、账号数据、接口密钥或第三方录音。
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

## 复验

打开页面检查手机及桌面宽度，点击“看真实动效”验证锚点、手动播放并核对 Mini 与全屏过渡，检查截图与正式下载链接。原始采集以 CI 工件为准。
