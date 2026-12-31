# 弦序 · 指弹练习室

静态吉他教学网站，支持六线谱、逐拍指法、技巧标记、变速和循环跟练。仓库包含《知我》、底鼓与双音配合、击弦与勾弦三节课。

进入 [弦序练习室](https://106.55.107.129/guitar/) 或 [第 5 小节半速循环](https://106.55.107.129/guitar/?lesson=zhiwo&bar=5&beat=2&through=3)。

## 逐行与整谱

从曲名旁或课程库点「看整谱」，也可以在六线谱上方切换「逐行」和「整谱」。浏览器会记住手动选择的展示方式。切换时保留当前拍、拍内分组、速度和循环区间。整谱按小节顺序显示段落、拍号和和弦提示，勾选「跟随播放」会在换行时把超出视野的小节滚到上方。取消勾选可以边听边往后看。

- [《知我》成风LL 指弹版整谱](https://106.55.107.129/guitar/?lesson=zhiwo&view=full&bar=1) 共 98 小节、388 拍，标准调弦，变调夹 1 品，84 BPM。链接中的 `view=full` 或 `view=line` 只指定本次打开的展示方式，可与小节、拍号位置和分轨参数一起用。
- [课程版 PDF](guitar/output/pdf/zhiwo-v1.pdf) 共 10 页，来自原始 `zhiwo` 第 1 版课件。「下载课程 PDF」提供这份固定版本。要保留本机修改的音符，打开整谱后点「打印整谱」，选择打印或另存为 PDF。
- 运行本地预览后，使用 `node tools/test-sheet.cjs` 检查整谱、循环、定位、缩放、课程切换及 PDF 下载。测试依赖 Playwright。

## 打击技巧图解

点击六线谱中的彩色符号，或用 Tab 选中后按回车或空格。播放器会暂停并定位到对应分组。图解用三张右手特写展示准备、触碰和回位，黄圈标明发力部位。可以放大图片、返回谱面，或直接半速循环练习。谱下图例和「技巧讲解」也能打开图解。

| 符号 | 演奏示例 | 课件标记 |
| --- | --- | --- |
| ＋ 打底鼓 | [第 5 小节第 2 拍](https://106.55.107.129/guitar/?lesson=zhiwo&bar=5&beat=2&move=kick) | `+` 或 `+&2-0` |
| ＊ 拍板 | [第 5 小节第 3 拍](https://106.55.107.129/guitar/?lesson=zhiwo&bar=5&beat=3&move=board) | 分组的 `actions` 包含「打板」或「拍板」 |
| × 拍弦 | [第 6 小节第 2 拍](https://106.55.107.129/guitar/?lesson=zhiwo&bar=6&beat=2&move=slap) | `6-x~拍弦`，普通闷音保持原标记 |

图解来自所提供的成风LL《知我》演示视频，九张右手局部图位于 `guitar/moves/`，只在打开相应图解时加载。手法说明供练习参考。图片随站点发布，未包含原视频或音轨。

本地预览时运行 `node tools/test-moves.cjs` 可用 Playwright 检查全曲符号的点击位置、图解、键盘操作、半速循环和示例链接。

## 音色与延音

在指板上方选择音色和延音，点「试听」听六、三、一弦依次发声。浏览器会记住这两项设置。

- 民谣钢弦、古典尼龙弦、清音电吉他、爵士电吉他和立式钢琴共使用 106 个实录单音。音色包由本站按需加载，每套约 1–3 MB。网络或解码失败时可用轻量合成音继续练习。
- 「短促」方便分辨落点，「自然」保留采样本身的衰减，「绵长」使用交叉淡化循环延长尾音。三档的常规时长上限约为 0.42、3.4 和 6 秒，谱面标记的时值、连音与制音也会影响实际长度。
- 每根弦独立发声。同弦再拨会收住前音，空拍与底鼓保留其他弦的余音。扫弦按方向错开发声，滑入和击勾弦为近似演示。
- 关联本地音视频后，跟练声音默认选「文件原声」。选「谱面演奏」可静音原片，同时保持画面同步。只有节拍网格的课程需先补充音符。

五套旋律音色的实录采样来自 [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound) 和 [FreePats Clean](https://github.com/freepats/electric-guitar-FSBS-clean)、[FreePats Jazz](https://github.com/freepats/electric-guitar-FSBS-jazz)。[来源清单](guitar/audio/SOURCES.txt) 和 [CC0 1.0 许可](guitar/audio/CC0-1.0.txt) 随站发布。许可仅涉及相应乐器单音采样。

## 分轨跟练

在指板上方点「独奏」只听一轨，点「还原」回到之前的组合。点轨名可以加入或关闭该轨，至少保留一轨。切换时沿用同一个播放进度、速度和循环区间。点「全部开启」恢复所有可用音轨。独奏时还可以跳到该轨首次发声的位置，跳转会退出当前循环。

| 音轨 | 内容 | 练习入口 |
| --- | --- | --- |
| 鼓点 | 底鼓、拍板 | [第 5 小节半速循环](https://106.55.107.129/guitar/?lesson=zhiwo&bar=5&beat=2&through=3&tracks=drums) |
| 拍弦 | 带拍弦标记的击弦声 | [第 6 小节第 2 拍](https://106.55.107.129/guitar/?lesson=zhiwo&bar=6&beat=2&tracks=slap) |
| 吉他 | 旋律、和弦、普通闷音 | [从开头听吉他](https://106.55.107.129/guitar/?lesson=zhiwo&bar=1&tracks=guitar) |
| 鼓点＋拍弦 | 关掉吉他，自己弹旋律 | [第 6 小节合练](https://106.55.107.129/guitar/?lesson=zhiwo&bar=6&tracks=drums,slap) |

分轨来自课件的音符和技巧标记。关联本地视频后，选轨会切换到「谱面演奏」，原片静音，画面保持同步。只有音视频、尚未录入音符的课件不显示分轨。节拍器独立开关。浏览器按曲目记住手动选轨，练习链接里的 `tracks` 参数只指定本次打开时的组合。

指板、讲解和六线谱的高度在同一曲目播放时保持稳定。长讲解可在卡片内滚动阅读。运行 `node tools/test-tracks.cjs` 可在本地预览时验证七种混音、播放中切换、循环、设置记忆和全曲逐组布局。

## 调节音量

打开音色旁的「调音」，点打底鼓、拍板、拍弦或吉他可暂停曲目并试听。拖动滑块调节音量，范围为 0–150%，0 为静音。吉他音量实时生效，打击声从下一击起生效。设置保存在本机。图解里的「听单声」使用固定示范音量。

三种技巧分别轮换三次实录敲击。底鼓保留琴箱低频，拍板突出手指触板声，拍弦保留短暂的撞品声。拍弦只制住标记的弦，多个拍弦标记落在同一分组时只触发一次。练习变速不会拉长打击声。网络或解码失败时自动使用合成声，可在面板中重试。

`guitar/audio/percussion.wav` 是从课程提供的成风LL《知我》原片中处理出的九个独立打击声，未按 CC0 发布。它与旋律音色分开加载。重建需安装 NumPy、SciPy 和 FFmpeg，再运行 `python tools/build-percussion.py <原片路径>`。本地预览服务运行时可用 `node tools/test-percussion.cjs` 检查采样轮换、混音、制音、图解试听、音量记忆和加载失败处理。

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
