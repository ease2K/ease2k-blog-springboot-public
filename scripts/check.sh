#!/usr/bin/env bash
# 使用现有 Java 27 选择逻辑；日常验证不重装本地前端依赖。
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-quick}" in
  quick) npm --prefix frontend run check ;;
  full)
    source scripts/java-tools.sh
    npm --prefix frontend run check
    npm --prefix frontend run build
    run_maven -B -ntp verify
    if [[ ! -d src/test ]]; then echo '未发现 src/test，本次只验证构建。'; fi
    ;;
  release)
    # 此模式会执行 npm ci，只在干净的构建副本或 CI 中使用。
    bash build-release.sh
    cd target/release
    file=ease2k-blog-springboot-postgresql.tar.gz
    if command -v sha256sum >/dev/null; then sha256sum -c "$file.sha256"; else shasum -a 256 -c "$file.sha256"; fi
    python3 - "$file" <<'PY'
import hashlib, pathlib, sys, tarfile
# 不解压发布包，核对启动所需文件与 JAR 摘要。
with tarfile.open(sys.argv[1]) as archive:
    files={m.name.removeprefix('./'):m for m in archive if m.isfile()}
    expected={'blog.jar','deploy/owner-schema.sql','start-local.sh','content.example/articles.json'}
    if expected-files.keys() or any(pathlib.PurePosixPath(f).name=='.env' or f.endswith(('.pem','.key','.p12')) for f in files):
        raise SystemExit('发布包缺少必要文件或含有敏感配置')
    if hashlib.sha256(archive.extractfile(files['blog.jar']).read()).digest()!=hashlib.sha256(pathlib.Path('blog.jar').read_bytes()).digest():
        raise SystemExit('包内 JAR 与本地构建不一致')
PY
    ;;
  *) echo '用法：bash scripts/check.sh quick|full|release' >&2; exit 2 ;;
esac
