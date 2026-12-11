#!/bin/bash
# edit.sh raw.mp4 cover.png WxH out.mp4
set -e
RAW=$1; COV=$2; SZ=$3; OUT=$4; W=${SZ%x*}; H=${SZ#*x}
segs="${SEGS}"
f=""; i=1; labels=""
for s in $segs; do a=${s%:*}; b=${s#*:}; f+="[0:v]trim=$a:$b,setpts=PTS-STARTPTS,scale=$W:$H,fps=30,format=yuv420p[s$i];"; labels+="[s$i]"; i=$((i+1)); done
n=$((i-1))
f+="${labels}concat=n=$n:v=1:a=0,settb=1/30[game];"
f+="[1:v]scale=$W:$H,fps=30,format=yuv420p,trim=0:2,setpts=PTS-STARTPTS,settb=1/30[cov];"
f+="[cov][game]xfade=transition=fade:duration=0.4:offset=1.6,format=yuv420p[v]"
ffmpeg -v error -y -i "$RAW" -loop 1 -t 2 -i "$COV" -filter_complex "$f" -map "[v]" -an -c:v libx264 -preset slow -crf 18 -profile:v high -pix_fmt yuv420p -movflags +faststart "$OUT"
