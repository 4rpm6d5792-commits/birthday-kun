# Birthday Journey（示例生日站）

一个多章节的沉浸式生日祝福网站：3D 场景、转场视频、照片墙、礼物盒、信件与许愿胶囊，手机竖屏与桌面横屏双档适配。

> 本仓库为脱敏示例版：所有真人照片已替换为占位图，所有个人文字（信件、留言、祝福语）已替换为示例文字，人名、日期、地点等身份信息已清除。把它改成你自己的版本时，替换占位图与示例文字即可。

## 快速运行（静态版，无锁屏）

```bash
cd birthday-journey
python3 -m http.server 8000
# 打开 http://localhost:8000
```

静态版下许愿胶囊的提交接口（`/api/wish`）不可用，页面其余功能正常。

## 带锁屏与许愿的完整版

`gate/` 是一个零依赖 Node 服务：四位密码锁屏（每次打开/刷新需重新输入）、签名会话 Cookie、许愿内容落盘保存。

```bash
# 1. 生成密码哈希（把 0101 换成你自己的四位密码）
node -e "console.log(require('crypto').createHash('sha256').update('0101').digest('hex'))"

# 2. 启动（在仓库根目录）
UNLOCK_CODE_HASH=<上一步的哈希> \
GATE_SECRET=<一段随机长字符串> \
PRIVATE_DIR=$PWD \
PORT=3210 \
node gate/server.js
# 打开 http://127.0.0.1:3210
```

环境变量见 `gate/.env.example`。**部署时务必自设密码与 GATE_SECRET，不要使用示例值。**许愿内容保存在 `gate/wishes.jsonl`（已加入 .gitignore，不要提交到仓库）。

生产部署建议在前面套一层 HTTPS 反向代理（如 nginx / Caddy），gate 本身只监听 127.0.0.1。

## 改成你自己的版本

1. **照片**：`assets/img-*.jpg` 与 `assets/gift-*.webp` 是占位图，换成你的照片（保持文件名与大致比例即可）。
2. **文字**：全站文案已替换为「示例标题 / 这里是示例文字…」等占位，在 `index.html` 与 `js/`、`*.js` 里搜索「示例」逐处替换。
3. **标题**：改 `index.html` 与 `gate/lock.html` 的 `<title>`。
4. **音乐**：`bgm.mp3` 为背景音乐，请替换为你有权使用的音频。
5. **场景素材**：`media/` 下为章节场景图、转场视频与 3D 模型，可按需替换；注意素材版权（见下）。

## 目录结构

```
index.html          入口（13 章结构）
*.js / js/          章节逻辑与交互
css/ *.css          章节样式
media/              场景图、转场视频、3D 模型（.glb / .gz）
assets/             照片墙与礼物图（示例版为占位图）
fonts/              网页字体
vendor/             Three.js
gate/               锁屏 + 许愿后端（可选）
```

## 隐私说明

- 示例版不含任何真实人名、照片、信件原文、日期、地点、域名、邮箱或密钥。
- 锁屏密码与会话密钥只通过环境变量注入，代码中无硬编码。
- 许愿接口会把提交内容与 IP 写入本地文件，部署者请自行妥善保管并告知访客。

## 版权提示

- 代码中包含 Three.js（MIT）与 GSAP（GreenSock 标准许可，商用需确认其条款）。
- `fonts/` 字体、`bgm.mp3` 音乐、`media/` 场景素材与 3D 模型可能涉及第三方版权，公开分发前请逐项确认授权，或替换为自有素材。
- 本项目许可证待仓库作者确认后补充。
