# 霜火地牢项目说明

- 本仓库维护原创像素游戏《霜火地牢》。无双割草和七层远征的技能树、存档独立。真人联机由服务器判定，房间只存在于内存。竞技场与 AI 练习共用 `arena-core.js`，不读写角色属性。组队地牢从各自的存档读取角色，每层通关由 `server/raid-saves.mjs` 在同一事务内分别更新无双角色。个人奖励只发给对应席位。
- 入口为 `index.html`，按加载顺序使用原生 JavaScript。改动游戏后运行 `python3 bundle.py --server-zip Frostfire-Server.zip` 生成离线 HTML 和服务包。旧版下载另存，分发文件由源码生成。
- `save-format.js` 由浏览器和 Node 共用。修改存档字段时兼顾已有存档的读回。检查断网、重启、设备间同步和并发冲突。服务端 SQLite 数据保留在版本目录外。
- 开发回归命令为 `python3 tests/overdrive.py`、`python3 tests/saves.py`、`python3 tests/multiplayer.py`、`python3 tests/coop.py` 和 `python3 tests/invitations.py`。检查战斗、技能树、联机、属性面板和存档管理在桌面及窄屏下的显示。生成服务包后用 `python3 tests/deployment.py` 在独立的 Docker Compose 项目中验证容器换版和存档持久性。
- 发布目标仓库为 `syAiJava/AI-creation` 的 `main` 分支。按当前用户要求提交游戏相关改动，发布后核对远端提交及重新打包的文件。不要提交账号凭据、存档码、玩家数据、测试浏览器资料或服务器连接信息。
- 推送到 `main` 后，跟进 `.github/workflows/release.yml` 的测试和发版结果，核对发布标签、提交及两份附件校验值。
- 当前服务启动、持久化路径和反向代理说明见 `server/README.md`。GitHub 源码推送和 VPS 上线是独立步骤。
