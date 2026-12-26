# LLM-101 学习网站维护与部署

由服务器 Agent 登录主机直接部署时，按[服务器部署手册](./SERVER.md)执行。该手册涵盖首次上线、更新、验收和回滚。下文另有本地开发与 GitHub Actions 自动发布的配置。

## 本地工作流

使用 Node.js 22.18+（推荐 24 LTS）、npm、Git、Bash 和 Python 3.9+。内容检查和部署脚本都只用 Python 标准库。安装依赖和首次下载浏览器需要联网。

```bash
npm ci
npx playwright install chromium webkit firefox
npm run docs:check
npm test
npm run docs:dev
```

在 Linux CI 环境，浏览器安装命令加上 `--with-deps`。开发时编辑原有 Markdown 和知识数据，VitePress 会重新生成页面和目录。勿直接编辑 `.site/`。Python 门禁 `bash scripts/check_all.sh` 会先重建知识网络与问题矩阵，接着校验链接、概念、题目、隐私和入口，再由 `docs:check` 生成网站输入。提交前检查两个自动生成文件的差异。新增文章应沿用仓库模板，补齐知识数据与入口，按需要更新 README 中的兴趣路线。主线只维护 `知识网络.yml` 中的 `main_path`。

停止开发服务后验证生产包。开发模式不注册 Service Worker，生产测试使用独立端口。测试前确保预览端口没有运行其他项目。

```bash
npm run docs:build
bash deploy/check.sh
npm run test:e2e
npm run test:desktop
npx playwright test tests/offline.spec.mjs --project=chromium -g "主动保存带图文章"
npm run docs:preview
```

预览地址默认是 `http://127.0.0.1:4173/`。测试会自己启动预览，也可以复用同一端口的本站预览。生产服务器只需要 `.vitepress/dist/` 内的静态文件。不要把仓库根目录、生成输入、私钥或测试结果上传到 Web 目录。

## 桌面和手机适配检查

`test:e2e` 用 Chromium 与 WebKit 验证手机触控、离线与阅读流程。`test:desktop` 用 Chromium、Firefox 与 WebKit 验证键鼠、窄窗口、横屏、平板和桌面，视口宽度从 280 到 3840 CSS 像素。Linux 测试机需安装中文字体，例如 `fonts-noto-cjk`。两组测试会复用同一报告目录，需留存时在下一组开始前复制 `playwright-report/`。

默认字体下，宽度达到 768px 显示顶部站点导航，阅读页从 960px 起显示左侧课程目录，1240px 起增加右侧大纲。放大浏览器默认字体时会推迟切换，保证正文宽度。用 Ctrl+K 或 ⌘K 打开搜索，用上下键选结果、Enter 打开、Esc 逐层关闭。在文中缩放窗口、切到下一课再返回，核对原段落仍可见。

发布前用实际 iPhone Safari 与 Android Chrome 打开 HTTPS 站点。依次检查横竖屏和安全区、软键盘下首条搜索结果、返回手势与图片双指缩放。保存一篇带图课程，添加到主屏幕，退出后断网从图标重新进入，确认可打开课程与配图。模拟视口不能覆盖这些系统行为。

## 域名和两种路径

将正式域名的 DNS A 记录指向服务器 IPv4，有可用 IPv6 时再添加 AAAA。开放 TCP 80/443，只允许管理来源访问 SSH。用 DNS 验证或已有 ACME 客户端申请证书，配置自动续签和续签后重载 Nginx。以下域名是示例，替换为实际域名。构建、预览、测试、安装四步应使用相同的路径环境。

```bash
export SITE_URL=https://learn.example.com
export SITE_BASE=/             # 子目录部署时改为 /llm-101/
npm run docs:build
bash deploy/check.sh
npm run test:e2e
npm run test:desktop
```

`SITE_URL` 只写协议和主机名，用于规范链接与分享信息。部署到子目录后，预览入口改为 `http://127.0.0.1:4173/llm-101/`。改路径要重新构建，不能直接挪动旧包。

## 首次准备服务器

在 Unix 服务器安装 Nginx、Python 3 和 OpenSSH。示例使用普通账户 `llmdeploy`，只给专用站点目录的写权限，不授予 sudo。首次由管理员在空目录初始化，以下为 Debian 系示例。

```bash
sudo adduser --disabled-password --gecos "" llmdeploy
sudo install -d -o llmdeploy -g llmdeploy -m 755 /srv/llm-101
sudo install -d -o llmdeploy -g llmdeploy -m 700 /srv/llm-101/incoming
sudo -u llmdeploy touch /srv/llm-101/.llm101-site
sudo install -d -o llmdeploy -g llmdeploy -m 700 /home/llmdeploy/.ssh
```

用独立的 Ed25519 部署密钥，在 `/home/llmdeploy/.ssh/authorized_keys` 增加公钥，可在公钥前加 `restrict` 禁止代理、转发和终端。文件归该账户所有、权限 600。私钥只存放在受保护的凭据中。通过服务器控制台执行 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`，与客户端获得的主机公钥指纹核对后，再将对应的完整 known_hosts 行保存到 Secrets。使用默认 SSH 端口 22。

站点目录内的 `current` 指向 `releases/<版本号>`，与 `immutable`、`incoming` 同一文件系统。Nginx 仅读取 `current` 下的公开站点，以及旧标签页所需的带哈希的脚本、样式和搜索数据。脚本设置目录权限 755、文件 644，临时上传区通过 700 隔离。确保 Nginx 用户可以穿过各级父目录。

按 [Nginx 示例](./nginx.conf) 替换域名与 TLS 证书路径，放在 Nginx 的 `http` 块所包含的站点配置目录。确认主配置已引入 `mime.types`。使用 `cleanUrls: false`，文章链接保留 `.html`，未知页面保留 404 响应码。带哈希的脚本、样式与搜索数据长期缓存，HTML、图、manifest、路由清单与 SW 每次重新验证。开启 gzip 后，HTML 和脚本应带压缩响应头。

子路径使用专用域名时，将示例中以下位置同步调整，`root` 的两个目录保持原样。在共用域名时只合并对应路径的 location，并检查其他应用的 SW 范围和 404 规则。

```nginx
error_page 404 /llm-101/404.html;
location = /llm-101 { return 301 /llm-101/; }
location = /llm-101/ { try_files /llm-101/index.html =404; }
location = /llm-101/manifest.webmanifest { default_type application/manifest+json; }
location ~ "^/llm-101/assets/.+\.[\w-]{8,}(?:\.lean)?\.(?:css|js|woff2|json)$" {
    try_files $uri @retained;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
location /llm-101/ { try_files $uri =404; }
```

保留示例中的 `location @retained`，专用域名其余路径使用 `location / { return 404; }`。先完成首次发布，执行 `sudo nginx -t && sudo systemctl reload nginx`。后续只切换静态目录，无需重载。

## GitHub Actions

在仓库 Settings → Secrets and variables → Actions → Variables 配置变量。在 Settings → Environments 新建 `production`，限制部署来源为受保护的默认分支，按需要启用审批，将四项 SSH 凭据配置为该环境的 Secrets。

| 名称 | 用途 |
| --- | --- |
| `SITE_URL` | 生产站点 HTTPS origin |
| `SITE_BASE` | 默认为 `/`，子路径示例为 `/llm-101/` |
| `DEPLOY_ENABLED` | 服务器和环境配置妥当后设为字符串 `true` |
| `DEPLOY_HOST` | 第 1 项 Secret，主机域名或 IPv4 |
| `DEPLOY_USER` | 第 2 项 Secret，部署用户，如 `llmdeploy` |
| `DEPLOY_KEY` | 第 3 项 Secret，完整部署私钥，保留换行 |
| `DEPLOY_KNOWN_HOSTS` | 第 4 项 Secret，核验过的完整主机公钥行 |

[工作流](../.github/workflows/site.yml) 在拉取请求和主分支推送时执行检查、构建、部署演练与双引擎测试。也可在 Actions → 学习网站 → Run workflow 选择默认分支手动运行。首次发布和日常更新使用同一流程。未启用发布或凭据不全时，摘要会说明跳过发布。改名默认分支时同步更改工作流的 push 分支过滤器。

发布任务使用独立并发组，下载刚验证的静态包。上传后验证 SHA-256，拒绝路径越界、链接、缺页与错误的部署路径。服务器持排他锁安装，校验批次顺序，保留旧版带哈希的脚本、样式和搜索数据硬链接，最后原子替换 `current`。脚本不清理历史版本。监控磁盘空间，确认活跃版本、长时间打开的标签页和回滚窗口后再安排维护。过期批次被拒绝时，在最新主分支重新触发工作流。

## 验证和回滚

```bash
site="${SITE_URL}${SITE_BASE}"
curl -sSI "$site"
curl -sSI "${site}sw.js"
curl -sSI "${site}manifest.webmanifest"
curl -sSI "${site}does-not-exist.html"   # 应为 404
curl -sSI -H 'Accept-Encoding: gzip' "${site}index.html"
```

在 HTTPS 上打开一篇中文路径课程，刷新、打开插图、查词，核对分享链接和搜索结果。在开发者工具检查 Service Worker 的 scope 与部署路径一致。保存一篇带图课程，关闭标签页，断网后从首页进入「我的」中的已离线文章，测试放大插图和未缓存页面提示。更新时先保持旧页面打开继续翻篇，看到提示再点「立即更新」，核对阅读位置。

打算回滚时先查看服务器上 `readlink /srv/llm-101/current` 和 `ls /srv/llm-101/releases`。从可信工作站的仓库目录执行以下命令，使用已验证的主机密钥，替换主机、路径和旧版本号。脚本会校验目标并在同一把锁下原子切换。切换后重复上述验证。

```bash
ssh -o StrictHostKeyChecking=yes llmdeploy@learn.example.com \
  'cd /srv/llm-101 && python3 - rollback 17-1-abcdef0 /' < deploy/release.py
```

## 离线数据边界

学习进度、收藏和设置保存在本机浏览器，清空学习进度不会删除离线课程。SW 只在生产版的安全上下文注册，缓存限定在部署路径内。基础资源、显式保存的课程与最近五篇普通访问课程分别管理。保存前校验路由的完整及精简两份脚本、HTML、样式、查看器、查词数据和正文配图，完整写入后才显示成功。新版准备好后，打开着的标签页可由读者决定何时切换。浏览器回收空间、清理站点数据或更换浏览器可能删除记录和离线副本。没有后台同步或跨设备账号。

## 视觉和性能复测

先运行 `npm run docs:preview`。另开终端使用相同的 `SITE_BASE`，并保持浏览器、系统中文字体和视口不变。

```bash
SHOTS=../screens-review npm run test:visual
# 逐张查看上次输出，确认后才将它指定为比较基线。新输出目录必须不存在。
APPROVED=../screens-review SHOTS=../screens-next npm run test:visual
ENGINE=webkit SHOTS=../screens-webkit npm run test:visual
PERF_FILE=../perf.json npm run test:perf
```

视觉脚本在项目外生成运行截图和差异摘要，拒绝覆盖旧目录。用 Chromium 的 CDP 输入事件测试双指缩放、拖动和复位，WebKit 另测点击放大和返回。性能脚本分别对首页、Token 长文和问题库做三次冷启动，模拟 4 Mbps 下行、80ms 延迟、四倍 CPU 降速，记录 LCP、CLS、长任务、请求、传输量和操作耗时。测试视口不能覆盖真机的系统手势、键盘和主屏幕安装。

## 内容和缓存维护

- 主线合并指向同一文章的概念，以首次出现顺序为准。改动主线需同步文章的课程导航，再执行 `npm run docs:check`。兴趣路线、专题与历史专题分开生成。文章 ID 由不含数字前缀的文件名派生，修改标题或序号可保留记录。改变文件名主体后可在「我的」清理失效记录。
- 原文和图片放在现有教学目录。生成器只公开读者需要的数据，站点和本地搜索不读取研究记录。不要向原文、插图、题面或公开字段写入隐私信息。
- 本地浏览器按文章记录进度。通过「我的」可单独清空进度或离线内容。浏览器回收存储后，需联网重新保存。生产升级先准备新外壳与已保存课程，再由读者点「立即更新」切换；旧资源保留用于已有标签页。
- 未设置 `SITE_URL` 的本地预览生成站内路径。公开部署务必填写真实 HTTPS 域名以生成绝对规范链接、分享图和 sitemap。
