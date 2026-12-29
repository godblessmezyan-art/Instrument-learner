# 弦序 · 指弹练习室

静态吉他教学网站，支持六线谱、逐拍指法、技巧标记、变速和循环跟练。仓库包含《知我》、底鼓与双音配合、击弦与勾弦三节课。

## 本地预览

在项目根目录运行以下命令。网页可直接通过 Python 3 提供的本地服务预览，无需前端构建。

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

打开 [本地练习室](http://127.0.0.1:8000/guitar/) 或 [第 5 小节半速练习](http://127.0.0.1:8000/guitar/?lesson=zhiwo&bar=5&beat=2&through=3)。在终端按 Ctrl+C 可停止预览。练习进度与关联媒体按浏览器和站点分别保存。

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
