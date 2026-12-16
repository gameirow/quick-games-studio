#!/bin/sh
# Rebuild one model: sh art/make.sh giraffe   (or: props)
cd "$(dirname "$0")/.." && "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python "art/blender/$1.py" -- public/art 2>&1 | grep -E "MODEL|rror|line [0-9]"
[ -f "public/art/$1.png" ] && python -c "
import os,sys; from PIL import Image; p='public/art/'+sys.argv[1]; Image.open(p+'.png').convert('RGB').save(p+'.webp',quality=88,method=6); os.remove(p+'.png'); print(p+'.webp',os.path.getsize(p+'.webp')//1024,'KB')" "$1"
