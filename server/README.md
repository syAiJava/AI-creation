# 霜火地牢 · 组队、对战与存档服务

## 封锁区 07 联机

- 用完整服务包启动，在服务器首页点「组队大厅」，或访问同一站点的 `/3d/#squad`。点公开房间直接加入，或点「快速加入」优先补满人数较多的房间。队员准备后，房主可以带 2–4 人开局。私密房不在大厅显示，收到链接或房间码的人仍可加入，请只分享给队友。
- 大厅在 `/api/siege` 上用 `watch` 接收公开列表。每 250 毫秒合并一次变更，空闲时每 6 秒发送保活。连接中断时客户端自动改用 `list` 刷新并定期尝试恢复推送。列表只包含至少一人连接的公开房，不含玩家名册、邀请票据或席位凭证。编号仅用于识别本局房间，房间关闭后可以复用。
- 房间、战斗和席位仅驻留内存。主动退出后释放席位，房主离开就自动交接。网络断开后在原标签页保留约 30 秒的重连时间。游戏服务重启会清空房间，请在空闲时更新。独立 HTML 支持单人离线游玩。
- `POST /api/siege` 使用同源短请求上传操作、NDJSON 长连接下发状态。由应用对支持 gzip 的客户端逐帧压缩并立即刷新。保持代理响应缓冲关闭，所有玩家连接同一个进程。无需额外端口或 WebSocket 升级。席位凭证仅用于请求头，不含存档权限。HTTP 明文传输，昵称和房间名请避免填写个人信息。
- `python3 bundle.py` 除生成三个网页，还从浏览器使用的脚本生成 `server/zone-rules.mjs`。发布包同时带有 `siege/art/team.webp`，只通过 `/3d/team.webp` 加载队伍头像。服务端以 60 Hz 处理移动、射击、命中、救援与波次，战斗期间每秒发送 12 个快照，投票时每秒 3 个。单进程最多 24 个房间、同时 4 局战斗。

## 启动

游戏根路径打开选择大厅。原版地牢可直接通过 `/dungeon/` 进入，原来的组队、竞技场邀请链接继续生效。`/3d/` 可进入《封锁区 07》的单人和组队生存。请将 `Frostfire-Lobby.html`、`Frostfire-Save.html` 和 `Frostfire-3D.html` 一起放在服务包根目录。3D 模式不申请服务器存档或新端口，当前只在浏览器保存设置和最高分。

解压完整服务包，在包含 `Frostfire-Save.html` 的目录中打开终端。使用 Node.js 24 LTS 或 22.13 及以上版本运行以下命令。无需安装 npm 依赖。

```sh
node server/main.mjs
```

浏览器打开 [http://127.0.0.1:3000](http://127.0.0.1:3000)。经典地牢战斗中自动存档，点顶栏的存档图标可手动保存。服务在启动时读取同目录单文件，更新游戏后需重启服务。若直接在源码仓库运行，请先执行 `python3 bundle.py`。

双击 HTML 可以离线游玩，默认只存本机。要从离线版接入服务，请打开「存档 → 服务器存档」，填写自己的游戏服务地址。已有存档码时选择「读取服务器存档」，首次连接可选择「连接并新建存档」上传现有进度。若浏览器限制本地文件联网，可导出 JSON，打开服务网页后导入。

## 公网部署

一台 Linux VPS 即可。朋友只需要浏览器。已有 Nginx 和 Node.js 的主机可以直接参看[只使用 80 的方案](#已有-nginx游戏只用-http-80)。下面的 Docker 命令在解压后的目录执行，该目录应包含 `compose.yaml`、`.dockerignore`、`Frostfire-Save.html` 和 `server/`。使用 Docker Engine 25 及以上和 Docker Compose 插件 2.24.4 及以上，无需给宿主机安装 Node.js。只运行一个游戏实例。

如果拿到带内置 ZIP 的 `Frostfire-VPS.sh`，可在首次安装时直接执行 `bash Frostfire-VPS.sh https 你的域名`、`bash Frostfire-VPS.sh http` 或 `bash Frostfire-VPS.sh local`，三选一。脚本使用 `ss`、`curl`、`unzip` 和常见 Linux 工具，自动校验解压到 `~/frostfire`、保存入口配置并启动容器。用 `bash Frostfire-VPS.sh check` 单独校验 ZIP，可比对 GitHub 发版说明中的 SHA-256。已有服务或数据卷请按下文换版。

### 先确认入口

在 VPS 运行 `ss -lnt '( sport = :80 or sport = :443 )'` 和 `docker ps`。已有网站、面板或反向代理占用端口时，请保留原服务，使用下文的「已有网站」方案。先确认没有其他名为 `frostfire` 的 Compose 项目。按实际入口在云安全组和主机防火墙允许 TCP 80，使用 HTTPS 时还要允许 TCP 443。不要开放数据库或额外的游戏端口。Docker 发布端口可能绕过部分主机防火墙规则，能限定来源时优先在云安全组限制。

**有域名，推荐使用 HTTPS。** 将游戏域名解析到 VPS 公网 IP，确认 A 记录以及可选的 AAAA 记录指向可访问的地址。将示例域名换成你的真实域名，首次启动时 Caddy 会自动申请证书，访问 80 时自动跳转到 443。

```sh
export FROSTFIRE_DOMAIN=game.example.com
export COMPOSE_FILE=compose.yaml:compose.https.yaml
docker compose up -d --build --wait
curl -fsS "https://$FROSTFIRE_DOMAIN/health"
```

**只有公网 IP，直接访问 80。** 纯 HTTP 会明文传送存档码和操作凭据，网络中的第三方可能读写角色。适合临时体验，建议用测试角色，正式存档请使用 HTTPS。确认可接受风险后在新终端执行以下命令。

```sh
export FROSTFIRE_BIND=80
docker compose up -d --build --wait
curl -fsS http://127.0.0.1/health
```

**已有网站。** 在新终端执行 `docker compose up -d --build --wait`，默认只监听 `127.0.0.1:3000`。把现有代理中独立的游戏域名指向它。游戏需要根路径。以下配置放入对应 Nginx 虚拟主机，别覆盖其他网站。

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header Authorization $http_authorization;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    gzip off;
    proxy_read_timeout 300s;
    client_max_body_size 300k;
}
```

### 已有 Nginx，游戏只用 HTTP 80

这一方案适合已经有其他网站的 Linux 主机。需要 systemd、Nginx 和安装在 `/usr/bin/node` 的 Node.js 22.13+ 或 24。游戏没有独立的 TCP 监听端口，Nginx 经 `/run/frostfire-game.sock` 连接服务。它与上面的 Compose 方案二选一。HTTP 会明文传输存档码，建议先用测试角色。

1. 确认新站点的主机名或 IPv4 地址没有与既有站点重名，检查 `/opt/frostfire`、`/var/lib/frostfire`、同名服务和套接字没有其他用途。将发行 ZIP 解压到新的只读版本目录，例如 `/opt/frostfire/releases/v1`。目录应允许服务用户读取和进入。查看 Nginx 工作进程用户，如非 `www-data`，请先在待安装的 `frostfire.socket` 中修改 `SocketUser`。
2. 首次安装时，使用有管理权限的账号在解压目录执行以下命令。套接字随系统启动，第一次访问会启动游戏。直接运行带 `nginx-unix` 的 Node 命令会因缺少套接字而退出。

```sh
ln -s /opt/frostfire/releases/v1 /opt/frostfire/current
install -m 0644 server/frostfire.socket server/frostfire.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now frostfire.socket
curl -fsS --unix-socket /run/frostfire-game.sock http://localhost/health
```

3. 把 `server/frostfire.nginx.conf.example` 里的 `game.example.com` 改为实际主机名或公网 IPv4，保留其他站点配置。若这个地址原来还有静态子目录，请把对应的 `location` 保留在新站点内。将单独的配置文件放入 Nginx 的 HTTP 配置目录，执行 `nginx -t && systemctl reload nginx`。从外网用该地址检查首页和 `/health`，用两台设备复制邀请链接并加入同一房间。不要将模板直接设为默认站点。
4. 角色存放在 `/var/lib/frostfire/saves.sqlite`。升级前等所有人离房，停止 `frostfire.socket` 和 `frostfire.service` 后备份整个数据目录（复制实际目录内容，注意 systemd 可能创建的符号链接）。新版本放在独立目录，切换 `current` 后启动 `frostfire.socket`，再检查健康和原角色。若单元文件有改动，同步安装后运行 `systemctl daemon-reload`。回退时切回旧版目录，保留数据。移除入口只需撤下游戏的独立站点，检查配置并平滑重载，再停用游戏套接字和服务。

### 邀请与验收

1. 用手机移动网络打开 `http://公网IP/health` 或 `https://你的域名/health`，应得到 `{"ok":true}`。只有本机能访问时，检查云安全组、防火墙、域名解析和端口占用。用 `docker compose ps` 和 `docker compose logs --tail 50` 检查启动及证书状态。容器健康不代表公网或证书已就绪。
2. 在同一个公网地址打开游戏首页，进入霜火地牢。房主点「组队地牢 → 创建房间 → 复制邀请链接」，通过自己的聊天软件发给朋友。第一次使用时会为每人创建不同的服务器角色。已有本服存档的玩家可先从首页恢复。旧单文件的玩家先导出 JSON，到公网游戏导入一次。浏览器按来源保存个人存档码，改域名或从 HTTP 切换到 HTTPS 前请先自行备份存档码。
3. 朋友打开链接即入房，核对角色后点「准备」。房主点「进入地牢」。想改名、导入角色或换技能树时，先「离开房间」再重新加入。复制受限时可手动复制已选中的链接，或把相同的网页地址和 6 位房间码发给朋友。通过 `localhost` 打开时只复制房间码。
4. 只有房间信息写在邀请链接的 `#` 后面。房间关闭、已满或已开战时不会自动入房。房间和席位随服务重启消失，已结算的奖励保留。每人只保管自己的存档码，不要放到链接、日志或聊天中。

### 换版与数据

- Compose 项目固定为 `frostfire`。数据保存在独立的 `frostfire_saves` 卷内，容器路径为 `/home/node/frostfire/saves.sqlite`。服务配置了自动重启。关机后由 Docker 服务随系统启动。不要删除数据卷或运行 `docker compose down -v`。
- 换版前等待所有人完成本层并退出，先备份。使用原入口对应的环境变量，新开终端后需重新设置。可在部署目录的私有 `.env` 中保存所选的 `FROSTFIRE_BIND` 或 `FROSTFIRE_DOMAIN` 和 `COMPOSE_FILE`，新版本使用相同配置。避免在新目录使用不同的项目名。
- 备份时先运行 `docker compose stop game`，再用 `umask 077` 和 `docker compose cp game:/home/node/frostfire ../frostfire-backup-$(date +%Y%m%d-%H%M%S)` 复制整个数据目录。用 `docker compose start game` 恢复。备份应加密保存在仓库以外。重建容器时无需回填备份，默认继续使用同一数据卷。
- 解压新版本到新目录，按原方案运行 `docker compose up -d --build --wait`，再次检查健康和角色。要回退时，在旧版本目录执行同样的命令。请保留上一版本。若只更新了文件而未重建容器，游戏仍是旧版。

## 在同一局域网组队或对战

在可信网络中，房主可用下列命令代替本机启动命令。只需要一台设备运行 Node.js。

```sh
node server/main.mjs --lan
```

1. 终端会显示这台机器的 IPv4 地址。若有多块网卡，选择与其他设备处于同一网络的那一项。房主与朋友都在浏览器打开这个地址。跨设备不能用 `localhost` 或 `127.0.0.1`。如有防火墙，仅允许可信局域网访问所选端口。
2. 选「组队地牢」或「联机对战」，输入不同的出战名。房主先建房，分享邀请链接或 6 位房间码。队友加入、准备后由房主开战。2–4 人开局，退出后由下一位队员接管房间。关掉或刷新页面会失去当前席位。短暂掉线请保留页面等待重连。
3. `--lan` 会监听全部 IPv4 网卡，同时开放游戏、房间和存档服务。已设置的 `HOST` 优先于 `--lan`。用 Ctrl+C 停服，房间随之消失，已写入的进度保留。跨公网游玩需要所有人能访问同一个服务地址。

### 组队地牢

- 每人使用自己的服务器存档。在「读取或导入角色」中可恢复同一服务上的存档，或导入旧版导出的 JSON。初次参加可直接创建新角色。只分享房间码或邀请链接，请勿把个人存档码交给队友。
- 入房前可选择带入无双割草或七层远征的技能树。无双角色提供等级、装备和武器，保留装备强化及被动效果。作弊加成和药剂不生效。房主可选普通或深渊，深渊经验提高 50%，基础碎晶翻倍。
- WASD 或触屏拖动移动，按住 J 自动攻击，K 霜震，L 流星，R 保护附近队友，空格闪避，E 和 C 使用已装备招式。触屏可直接点按技能。靠近倒地队友停留 1.6 秒可救援。烬王半血时先打两名守卫破盾。
- 180 秒内依次通过三层。每层通关分别给各角色保存装备、碎晶和经验，下一层直接获得新属性。团灭、退出或重启不会撤销已结算楼层。切回无双模式后可按 T 分配升级获得的技能点。远征与单人战场保持原进度。

### 联机对战

选择赤刃、凛霜或幽雷，所有玩家使用固定起始属性，与存档独立。WASD 或拖动移动，长按 J 自动射击，鼠标按住指定方向，K 和 L 释放流派招式，R 格挡，空格闪避。3 次击杀或 90 秒结算。

## 换设备和离线恢复

1. 在原设备点「存档 → 服务器存档 → 复制」。确认已同步后妥善保管存档码。
2. 在新设备打开同一个服务地址，输入存档码，核对进度后确认载入。不同设备上的 `127.0.0.1` 指向各自本机，跨设备需使用可以共同访问的服务器地址。
3. 存档码相当于密码，持码者能读取或覆盖进度。服务器仅保存其 SHA-256 摘要。导出的 JSON 不含存档码。不要把存档码、数据库或备份放进 Git 仓库。
4. 网络故障时，已加载的网页仍然可玩。连接恢复后会重试。两台设备分别推进后会提示选择，可在决定前先导出本机存档。显示「临时存档」时，关闭前请手动导出。

## 部署和数据

| 环境变量 | 默认值 | 作用 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 监听地址 |
| `PORT` | `3000` | 监听端口 |
| `FROSTFIRE_DATA` | 用户主目录下的 `.local/share/frostfire` | SQLite 数据目录 |
| `FROSTFIRE_MAX_SAVES` | Node 直接启动为 0，Compose 为 2000 | 服务器角色数量上限，0 表示不限。满额时现有角色仍可更新和结算 |
| `FROSTFIRE_BIND` | `127.0.0.1:3000` | Compose 直接对外发布的地址与端口，HTTPS 模式下游戏端口不对外开放 |
| `FROSTFIRE_PROXY` | 未设置 | 配套的隔离网关使用 `caddy`，systemd 私有套接字使用 `nginx-unix`。直接对外提供 TCP 服务时保持未设置 |

- 数据目录应独立于版本目录，跨版本保留。停服后可备份整个目录，恢复时将服务指向该目录。使用非特权系统用户运行服务。
- 公网使用时建议在前面配置 HTTPS 反向代理，将 80 端口的 HTTP 请求重定向到 HTTPS，代理到本机 3000 端口。仅在可信网络使用明文 HTTP。代理需保留原始 `Host` 和 `Authorization` 请求头、允许至少 257 KiB 请求并禁用 API 缓存，不要记录存档码或对战令牌。
- `POST /api/arena` 既接收短命令也提供长连接 NDJSON 响应流。反向代理需关闭此路径的响应缓冲和压缩，允许长连接。所有房间与存档请求需发往同一个 Node 进程。当前上限 64 个同时存在的房间，断开的席位保留约 15 秒。服务器每秒判定 60 步，约每秒推送 20 帧。
- `POST /api/save/raid` 只在创建或加入组队房间时使用本人存档码及已同步的版本号。后续操作使用临时席位令牌。同一角色同时只能占一个席位，期间普通写入会被拒绝。每层全队的奖励在同一 SQLite 事务中按各自的版本号写入，任一写入失败时整层回滚。个人装备明细只随对应席位的私有回执发送。
- 服务提供 `GET /health` 健康检查。游戏使用 `GET /api/save` 和 `POST /api/save`，由存档码区分玩家，按版本号更新并处理重复请求。JSON 进度上限为 256 KiB。
- 本服务为朋友间游玩设计。战斗由服务器判定，角色可以从离线存档导入，无法保证此前的单人进度未经修改。多人公网开放前应限制新建存档的频率和总量，并定期备份数据。
