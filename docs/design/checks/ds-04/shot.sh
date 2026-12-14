#!/bin/sh
# shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale] -> $OUT/shot-<name>-<y>.png (OUT defaults to this folder’s out/)
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
D="${OUT:-$(cd "$(dirname "$0")" && pwd)/out}"
"$C" --headless=new --disable-gpu --hide-scrollbars --virtual-time-budget=8000 --window-size=$2,$3 --screenshot=$D/full-$1.png "file://$D/_probe-$1" >/dev/null 2>&1
python3 - "$D" "$1" $4 $5 $6 $7 ${8:-1} <<'PY'
import sys
from PIL import Image
d,name,x,y,w,h,s=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:])
im=Image.open(d+'/full-'+name+'.png').crop((int(x),int(y),int(x+w),int(y+h)))
if s!=1: im=im.resize((int(w*s),int(h*s)))
out=d+'/shot-'+name.split('.')[0]+f'-{int(y)}.png'; im.save(out); print(out)
PY
