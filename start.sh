#!/bin/sh
cd "$(dirname "$0")"
echo "TaskFlow demo server: http://localhost:8000/frontend/pages/app/reports/project-progress.html"
python3 -m http.server 8000
