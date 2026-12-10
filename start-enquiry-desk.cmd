@echo off
cd /d "C:\Users\PRADEEP\Downloads\enquiry-desk-source"
set NITRO_PORT=3000
set NITRO_HOST=0.0.0.0
"C:\Program Files\nodejs\node.exe" --env-file=.env .output\server\index.mjs
