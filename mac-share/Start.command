#!/bin/bash
# macOS Terminal launcher. Closing this process stops both servers and the tunnel.
set -eu
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
unset PERL5OPT PERL5LIB
cd "$(dirname "$0")/Resources"
if [ ! -x /usr/bin/perl ]; then
  echo "这台 Mac 缺少系统 Perl，未启动分享。"
  exit 1
fi
exec /usr/bin/perl ./share.pl "$@"
