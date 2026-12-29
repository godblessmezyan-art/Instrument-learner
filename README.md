# 弦序 · 指弹练习室

静态吉他教学网站，支持六线谱、逐拍指法、技巧标记、变速和循环跟练。仓库包含《知我》、底鼓与双音配合、击弦与勾弦三节课。

进入 [弦序练习室](https://106.55.107.129/guitar/) 或 [第 5 小节半速循环](https://106.55.107.129/guitar/?lesson=zhiwo&bar=5&beat=2&through=3)。

## 音色与延音

在指板上方选择音色和延音，点「试听」听六、三、一弦依次发声。浏览器会记住这两项设置。

- 民谣钢弦、古典尼龙弦、清音电吉他、爵士电吉他和立式钢琴共使用 106 个实录单音。音色包由本站按需加载，每套约 1–3 MB。网络或解码失败时可用轻量合成音继续练习。
- 「短促」方便分辨落点，「自然」保留采样本身的衰减，「绵长」使用交叉淡化循环延长尾音。三档的常规时长上限约为 0.42、3.4 和 6 秒，谱面标记的时值、连音与制音也会影响实际长度。
- 每根弦独立发声。同弦再拨会收住前音，空拍与底鼓保留其他弦的余音。扫弦按方向错开发声，滑入、击勾弦和打击声为近似演示。
- 关联本地音视频后，跟练声音默认选「文件原声」。选「谱面演奏」可静音原片，同时保持画面同步。只有节拍网格的课程需先补充音符。

实录采样来自 [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound) 和 [FreePats Clean](https://github.com/freepats/electric-guitar-FSBS-clean)、[FreePats Jazz](https://github.com/freepats/electric-guitar-FSBS-jazz)。[来源清单](guitar/audio/SOURCES.txt) 和 [CC0 1.0 许可](guitar/audio/CC0-1.0.txt) 随站发布。许可仅涉及相应乐器采样。

## 本地预览

在项目根目录运行以下命令。网页可直接通过 Python 3 提供的本地服务预览，无需前端构建。

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

打开 [本地练习室](http://127.0.0.1:8000/guitar/) 或 [第 5 小节半速练习](http://127.0.0.1:8000/guitar/?lesson=zhiwo&bar=5&beat=2&through=3)。在终端按 Ctrl+C 可停止预览。练习进度与关联媒体按浏览器和站点分别保存。

## 音源维护

仓库已含可直接使用的 `.bank` 文件。重建时使用 Python 3.10 以上、NumPy 和带 libmp3lame 的 FFmpeg，在项目根目录运行 `python tools/build-samples.py`。脚本按 [清单](tools/sources.json) 中锁定的版本获取单音，校验 SHA-256，裁切、归一化并编码。原始缓存目录为 `.sample-cache/`。

本地预览服务运行时，可在另一个终端执行 `node tools/test-audio.cjs`。测试依赖 Playwright，Windows 使用 Edge，其他平台使用 Playwright 的 Chromium。测试会渲染离线音频，测量三档延音、制音和切换音色的效果，并检查加载失败时的回退与重试。

## 课件检查

使用 Node.js 运行以下命令检查《知我》的逐拍数据。

```powershell
node course-check.cjs guitar/lessons/zhiwo.json
```

- `guitar/` 包含前端、课程库和 alphaTab 依赖及许可证。
- `guitar/lessons/index.json` 维护公开课程目录。
- `lesson.schema.json` 描述课件格式。
- [课程维护说明](课程维护.md) 记录了课件制作、单课发布和回退方法。发布脚本需要 Python 3、Paramiko 和 Node.js。

原始音视频、SSH 私钥与个人练习记录请保存在仓库外。
