#!/bin/bash
# 双击运行：在本目录起一个本地静态服务器并打开清单页面，关闭终端窗口即结束。
cd "$(dirname "$0")" || exit 1
PORT=8765
if command -v python3 >/dev/null 2>&1; then
  echo "已在 http://localhost:$PORT/ 启动清单，关闭此窗口即可停止服务。"
  (sleep 1 && open "http://localhost:$PORT/index.html") &
  python3 -m http.server "$PORT"
else
  echo "未找到 python3，直接打开本地文件（离线缓存功能将不可用）。"
  open "index.html"
fi
