#!/bin/bash
# 海报万花筒 启动脚本
# 固定监听端口: 8888

PORT=8888
DIR="$(cd "$(dirname "$0")" && pwd)"

# 先停掉已有的同端口服务
lsof -ti:$PORT | xargs -r kill -9 2>/dev/null

echo "🎨 启动海报万花筒..."
echo "   端口: $PORT"
echo "   目录: $DIR"
echo "   访问: http://localhost:$PORT"

cd "$DIR" && nohup python3 -m http.server $PORT > /dev/null 2>&1 &

echo "✅ 已启动 (PID: $!)"
