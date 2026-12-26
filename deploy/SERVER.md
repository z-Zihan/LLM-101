# LLM-101 服务器部署手册

适用于服务器 Agent 在 Linux 主机上直接构建和发布。以下命令使用 Debian / Ubuntu、Bash、Nginx 和独立 HTTPS 域名。站点是 VitePress 生成的静态文件。运行时只需 Web 服务器，无需常驻 Node.js、PM2、数据库或模型 API 密钥。

## 给服务器 Agent 的任务

把实际域名和路径填进这段话即可交接。

> 请按本手册将 `https://github.com/z-Zihan/LLM-101.git` 的 `main` 部署到 `https://learn.example.com/`。先核对现有站点、端口、DNS、证书和发布方式，保留旧版本及原配置。只对外提供构建出的静态文件，完成 HTTPS、中文文章直达、404、缓存及离线功能验收。有旧版且新版本验收失败时恢复旧版。回报最终网址、提交 SHA、前后版本号、测试证据、未完成项及回滚方式。不要回传私钥、令牌或其他站点的配置。

| 入口 | `SITE_URL` | `SITE_BASE` | Nginx 的 `root` |
| --- | --- | --- | --- |
| 独立域名根路径 | `https://learn.example.com` | `/` | `/srv/llm-101/current` |
| 子目录 | `https://learn.example.com` | `/llm-101/` | `/srv/llm-101/current` |

`SITE_URL` 只填协议和主机，末尾不加斜杠。`SITE_BASE` 必须以斜杠开始和结束，只用英文字母、数字、下划线和短横线。示例域名须换成真实域名。更换域名或路径后重新构建。以下步骤默认走根路径，子目录在第 2、4 步做相应调整。

## 1. 管理员检查环境并初始化

1. 检查 DNS、负载均衡、`sudo ss -ltnp` 和现有虚拟主机。确认域名指向目标入口，80、443 可达。模板默认监听 IPv4，发布 AAAA 记录前还要配置 `listen [::]:80;` 和 `listen [::]:443 ssl;` 并实测 IPv6。
2. 如果已有 Nginx、网关或面板管理站点，复用现有入口，仅为本站增加规则。不要替换默认站、抢占端口、开放开发端口或重写其他站点。如果由网关终止 TLS，保留网关的证书和跳转策略，避免重复跳转。
3. 确认未同时运行另一套发布任务。若已由 GitHub Actions 部署，沿用[自动发布流程](./README.md#github-actions)，不要同时手动安装。首次服务器直部署无需设置 GitHub Secrets 或开启 `DEPLOY_ENABLED`。

新主机可由管理员执行以下初始化。已有专用账户或目录时先核对归属和内容，只补缺失项。不要在未知目录上创建站点标记。

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates python3 tar diffutils nginx
sudo adduser --disabled-password --gecos "" llmdeploy
sudo install -d -o llmdeploy -g llmdeploy -m 755 /srv/llm-101
sudo install -d -o llmdeploy -g llmdeploy -m 700 /srv/llm-101/incoming
sudo -u llmdeploy touch /srv/llm-101/.llm101-site
```

部署账户不需要 sudo。`releases` 和 `immutable` 由安装器创建，必须在同一文件系统内且不能是符号链接。`current` 初始不存在，后续由安装器原子切换。Nginx 用户需要能穿过父目录并读取公开文件。

## 2. 用部署账户构建

管理员执行 `sudo -iu llmdeploy`，在该账户的 Bash 中使用 Node.js 24 LTS（项目最低 22.18）和配套 npm。若系统 Node 版本过低，先用主机已有的版本管理器或 [Node.js 官方发行版](https://nodejs.org/en/download)安装并检查 PATH。Python 需要 3.9 或以上。保留完整 Git 历史供文章日期和内容检查使用。

首次构建执行一次克隆。源码位于用户主目录，始终与 Web 目录隔离。

```bash
git clone --branch main --single-branch https://github.com/z-Zihan/LLM-101.git "$HOME/LLM-101"
```

首次和后续更新都从下面的命令开始。**第 2、3 步在同一个部署账户的 Bash 会话内顺序执行**。先填写 `SITE_URL` 和 `SITE_BASE`，保留示例域名会主动停止。命令失败时保留现场。若源码目录有本地修改或分支分叉，先查明原因。

```bash
set -euo pipefail
export SITE_URL='https://learn.example.com'
export SITE_BASE='/'
[[ "$SITE_URL" =~ ^https://[a-zA-Z0-9.-]+$ && "$SITE_URL" != *.example.com ]]
repo="$HOME/LLM-101"
site=/srv/llm-101
cd "$repo"
test "$(git branch --show-current)" = main
test -z "$(git status --porcelain)"
test "$(git remote get-url origin)" = 'https://github.com/z-Zihan/LLM-101.git'
git fetch origin main
git merge --ff-only origin/main
sha=$(git rev-parse HEAD)
test "$sha" = "$(git rev-parse origin/main)"
printf '待发布提交 %s\n' "$sha"
node --version
npm --version
python3 --version
npm ci --include=dev
npm run docs:check
git diff --exit-code -- 知识网络.md 真实问题矩阵.md
npm test
npm run docs:build
bash deploy/check.sh
```

命令按上方的 HTTPS 克隆地址核对仓库。已有 SSH 副本需先核实仓库归属，并将地址检查改成实际的 SSH 地址。核对[网站工作流](https://github.com/z-Zihan/LLM-101/actions/workflows/site.yml)中对应提交的 `verify` 结果。`npm ci --include=dev` 会安装构建工具。`docs:build` 生成 `.vitepress/dist/`，随后校验静态链接、配图和答案。`deploy/check.sh` 仅在临时目录演练安装与回滚，不会切换线上版本。缺少 CI 结果时可按[本地工作流](./README.md#本地工作流)补跑浏览器测试。

## 3. 打包并切换版本

**已有站点执行本步会立即切换流量。** 先确认域名、路径和原站点配置一致，记录旧目标。首次部署在此步完成后再启用 Nginx。

```bash
cd "$site"
test -f .llm101-site
previous=none
if [ -L current ]; then
  previous=$(readlink current)
  test -s "current${SITE_BASE}index.html"
fi
printf '旧目标 %s\n' "$previous"
id="0-$(date +%s)-$sha"
archive="$site/incoming/$id.tgz"
test ! -e "$archive"
tar -czf "$archive" -C "$repo/.vitepress/dist" .
digest=$(sha256sum "$archive" | cut -d' ' -f1)
python3 "$repo/deploy/release.py" install "$id" "$SITE_BASE" "$archive" "$digest"
test "$(readlink current)" = "releases/$id"
test -s "current${SITE_BASE}index.html"
printf '当前目标 %s  包 SHA256 %s\n' "$(readlink current)" "$digest"
rm -- "$archive"
```

- 只打包 `dist` **里面的文件**。安装器检查摘要、归档成员、入口文件和 manifest 路径，并自动创建子目录。不要再套一层 `dist` 或 `llm-101`。只让 Nginx 公开 `current` 和指定的历史哈希资源。
- [安装器](./release.py)按版本号前两段整数比较所有保留版本。手工版本用 `0-秒级时间戳-提交SHA`，第一段留在 0，方便未来由 GitHub Actions 的正数批次接管。若非零批次已存在，手工批次会被拒绝。回滚也不会清空批次上限。不要删除旧版本来绕过检查。
- `deploy/publish.sh` 供 Actions 通过 SSH 上传使用。服务器本机只调用 `release.py`。避免多个 Agent 并行构建同一工作目录。

## 4. 管理员接入 HTTPS 和 Nginx

在管理员会话执行。首次启用前确认主配置在 `http` 内加载 `mime.types` 和 `/etc/nginx/conf.d/*.conf`。备份已有本站配置到加载目录以外。确认域名和证书路径后再写入配置。

1. 先申请证书。已有证书可直接使用。新独立域名可用 DNS 验证，或在 DNS 已生效、80 端口指向本机 Nginx 时，用 Certbot 的 Nginx 插件申请。不要加载引用尚不存在证书的 TLS 配置。

   ```bash
   sudo apt-get install -y certbot python3-certbot-nginx
   sudo nginx -t
   sudo certbot certonly --nginx -d learn.example.com
   sudo certbot certificates
   ```

2. **根路径**使用[仓库模板](./nginx.conf)。下面仅适用于全新站点且证书位于 `/etc/letsencrypt/live/真实域名/` 的情况。证书目录有编号或路径不同则按实际结果调整。已有配置应先比对再合并。

   ```bash
   set -euo pipefail
   domain='learn.example.com'
   [[ "$domain" =~ ^[a-zA-Z0-9.-]+$ && "$domain" != *.example.com ]]
   conf=/etc/nginx/conf.d/llm-101.conf
   sudo test ! -e "$conf"
   sudo test ! -L "$conf"
   sudo test -s "/etc/letsencrypt/live/$domain/fullchain.pem"
   sudo test -s "/etc/letsencrypt/live/$domain/privkey.pem"
   sudo sed "s/learn\.example\.com/$domain/g" /home/llmdeploy/LLM-101/deploy/nginx.conf |
     sudo tee "$conf" >/dev/null
   sudo nginx -t
   sudo systemctl reload nginx
   ```

   **子目录**请跳过上面的根路径命令，按[子目录配置](./README.md#首次准备服务器)调整首页、资源、manifest、404 和旧资源回退。共用域名时，只改本站路径，检查其他站点的 Service Worker 和 location 优先级。变更后运行 `sudo nginx -t && sudo systemctl reload nginx`。若校验失败，移走新建的错误配置或恢复备份，重新校验后再重载。

3. 确认证书自动续签和成功续签后的 Nginx 重载。使用 Certbot 时可运行 `sudo certbot renew --dry-run` 验证。HTML、`sw.js`、manifest 和非哈希图片需重新验证，仅给带哈希的资源设置长期缓存。保留 `.html` 和真实 404。关闭 CDN 的 HTML/JS 改写、图片转码和自动去后缀，避免离线完整性校验失败。gzip 或 Brotli 传输压缩可以保留。

## 5. 验收后再报告上线

切回 `llmdeploy` 会话，沿用第 2 步的 `SITE_URL` 和 `SITE_BASE`，新会话需重新导出这两个变量。以下检查会比较线上解压后的响应和当前版本文件，验证中文路径及真实 404。另从公网验证证书、域名和 HTTP 到 HTTPS 跳转。

```bash
set -euo pipefail
url="${SITE_URL}${SITE_BASE}"
public="/srv/llm-101/current${SITE_BASE}"
article='docs/02-聊天Token与上下文/04-Token到底是什么.html'
encoded=$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$article")
for path in '' 'questions.html' 'manifest.webmanifest' 'sw.js' 'sitemap.xml' "$article"; do
  request=$path
  if [ "$path" = "$article" ]; then request=$encoded; fi
  curl -fsS --compressed --max-time 30 "$url$request" | cmp - "$public${path:-index.html}"
  printf '已比对 %s\n' "$url$request"
done
test "$(curl -sS -o /dev/null -w '%{http_code}' "${url}llm101-missing-check.html")" = 404
curl -sSI "${url}sw.js"
curl -sSI "${url}manifest.webmanifest"
```

- 首页、中文课程刷新、问题库与搜索均可用。检查网页源代码中的 canonical 和 `sitemap.xml` 指向正式域名及路径。确认脚本 MIME 正确，`sw.js` 无长缓存，manifest 的 `scope` 与 `start_url` 等于 `SITE_BASE`。
- 用浏览器打开带图文章，点开图片，从问题进入对应答案。检查 Service Worker 已在目标路径激活，保存课程，关闭标签后断网重新从首页进入「我的」并打开这篇文章。有实体手机时再查键盘、返回手势和主屏幕启动。未执行的设备验证单列说明。
- 首页正常但资源 404 时先比对 `SITE_BASE`、Nginx 路径和 `current` 指向。403 时检查目录遍历权限。内容比对失败时查 CDN、旧缓存、错误域名和响应改写。不要用全站回退到首页掩盖缺失文件。

## 6. 更新和回滚

日常更新重复第 2 步的构建段、第 3 步和第 5 步。配置未变时不用重载 Nginx。保留旧版和 `immutable` 供回滚及旧标签页继续阅读，定期检查磁盘容量。

验收失败时先确认 `current` 仍指向本次失败的版本，避免覆盖其他人后续发布。由 `llmdeploy` 使用第 3 步记录的旧目标，去掉 `releases/` 前缀后填入下方。`SITE_BASE` 必须与旧版本一致。

```bash
set -euo pipefail
cd /srv/llm-101
readlink current
ls -1 releases
old_id='替换为上次记录的版本号'
python3 "$HOME/LLM-101/deploy/release.py" rollback "$old_id" "$SITE_BASE"
test "$(readlink current)" = "releases/$old_id"
```

若同时改过域名、证书或路径，还需恢复原站点配置，测试并重载 Nginx。随后重复第 5 步。首次部署没有旧版本时，撤下本次新增的站点入口或恢复原入口，保留错误日志和失败版本供排查。

交付时附上最终 URL、Git SHA、当前与上个版本号、证书续签方式、验收结果、回滚命令和未验证事项。不要将构建成功或 Actions 绿色状态单独当成生产已上线的证据。
