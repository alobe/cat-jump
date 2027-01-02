# 猫咪游乐场 · macOS 临时分享

使用方法见 [使用说明](使用说明.txt)。分发时交付完整 ZIP，里面同时包含两个架构的 Cloudflare 官方程序。Mac 运行时无需 Python。

## 在仓库内打包

在仓库根目录用 Python 3 构建。工具调用现有的 `scripts/build.py`，从同一份源码生成两款独立 HTML。首页插图复用这两份 HTML 里的 WebP。更改游戏或插图后要重新打包。

```sh
python3 -B mac-share/pack.py ../CatGames-Mac.zip
```

首次构建会从 Cloudflare 的 GitHub Release 和 npm 下载依赖，按固定校验值核对文件。可传入 `--cache 目录` 复用已验证的缓存。更新 cloudflared 时需要一起更新 `pack.py` 里的版本与文件摘要、`share.pl` 里的可执行文件摘要以及第三方许可，并检查两个架构的 macOS 最低版本。

## 本地检查

在可运行 Perl 和 gzip 的系统上解压 ZIP 后运行下面的命令。这个选项只启动回环地址上的两个服务，不申请公网链接。浏览器打开终端显示的本机游戏地址，在首页测试两款游戏。在本机管理面板点击停止即可关闭服务。

```sh
cd 猫咪游乐场
./开始分享.command --local-only
```

常规启动下，只有游戏端口交给 [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)。本机管理端口使用随机会话路径。停止操作校验本机地址、请求来源和自定义请求头。公网检测从临时域名读取本次运行独有的随机值，不把管理地址或会话路径发送到公网。
