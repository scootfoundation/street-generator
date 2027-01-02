#!/bin/bash
# What a fresh Linux machine (an agent's, or GitHub's) needs for the native app. About half a minute.
#   bash native/setup.sh           all of it
#   bash native/setup.sh tracer    only what the renderer needs, without the window
set -e
here=$(cd "$(dirname "$0")" && pwd)
say() { [ "$(id -u)" = 0 ] && "$@" || sudo "$@"; }
need="mesa-vulkan-drivers" # a stand-in for a graphics card, ray tracing included
[ "$1" = tracer ] || need="$need libwebkit2gtk-4.1-dev libxdo-dev"
if ! dpkg -s $need >/dev/null 2>&1; then
  say apt-get update -qq || true # one unreachable list is no reason to stop
  say apt-get install -y -qq $need >/dev/null
fi

# the grain cleaner goes beside the program
v=2.5.1
to="$here/target/release"
if [ ! -e "$to/libOpenImageDenoise.so.2" ]; then
  mkdir -p "$to"
  tmp=$(mktemp -d)
  curl -fsSL -o "$tmp/oidn.tar.gz" "https://github.com/RenderKit/oidn/releases/download/v$v/oidn-$v.x86_64.linux.tar.gz"
  echo "743c3e2aff8c220d5d70fe6cb970fb3d36f2702d2693c61d1d148e404cf37cd6  $tmp/oidn.tar.gz" | sha256sum -c --quiet
  tar xzf "$tmp/oidn.tar.gz" -C "$tmp"
  cp -P "$tmp"/oidn-*/lib/libOpenImageDenoise{.so*,_core.so*,_device_cpu.so*} "$tmp"/oidn-*/lib/libtbb.so* "$to/"
  rm -r "$tmp"
fi
echo "ready: cd native && cargo build --release"
