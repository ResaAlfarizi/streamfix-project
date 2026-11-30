#!/bin/bash
# StreamFix Test Data Setup
# Jalankan dari root project: bash scripts/setup-test-data.sh
# Membuat dummy video file untuk keperluan demo (bukan video asli)
#
# SYARAT: dijalankan di Linux VM (Node 1 atau Node 2)
# File akan tersimpan di:
#   - ~/streamfix-project/backend/videos/  (untuk streaming demo)
#   - ~/streamfix-project/week6/files/     (untuk CDN demo Week 6)

set -e

# Deteksi root project (satu folder di atas scripts/)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "================================================"
echo "   StreamFix Test Data Setup"
echo "   Project root: $PROJECT_ROOT"
echo "================================================"
echo ""

# Buat direktori jika belum ada
echo "📁 Creating directories..."
mkdir -p "$PROJECT_ROOT/backend/videos"
mkdir -p "$PROJECT_ROOT/week6/files"
echo "✅ Directories OK"
echo ""

# Fungsi buat file dummy menggunakan dd
# dd if=/dev/zero → isi dengan null bytes (cepat, tidak memakai disk random)
create_dummy_file() {
    local filename="$1"
    local size_mb="$2"
    local directory="$3"
    local filepath="$directory/$filename"

    if [ -f "$filepath" ]; then
        echo "  Skipping $filename (sudah ada)"
    else
        echo "  Creating $filename (${size_mb}MB)..."
        dd if=/dev/zero of="$filepath" bs=1M count="$size_mb" status=none
    fi
}

# ===========================
# Backend video files (untuk endpoint /api/playback/stream/:id)
# ===========================
echo "🎬 Creating backend video files..."
BACKEND_VIDEOS="$PROJECT_ROOT/backend/videos"

create_dummy_file "matrix.mp4"        10 "$BACKEND_VIDEOS"
create_dummy_file "matrix-reloaded.mp4" 10 "$BACKEND_VIDEOS"
create_dummy_file "inception.mp4"     12 "$BACKEND_VIDEOS"
create_dummy_file "dark-knight.mp4"   13 "$BACKEND_VIDEOS"
create_dummy_file "interstellar.mp4"  14 "$BACKEND_VIDEOS"
create_dummy_file "shawshank.mp4"     12 "$BACKEND_VIDEOS"
create_dummy_file "pulp-fiction.mp4"  11 "$BACKEND_VIDEOS"
create_dummy_file "fight-club.mp4"    11 "$BACKEND_VIDEOS"
create_dummy_file "lotr.mp4"          15 "$BACKEND_VIDEOS"
create_dummy_file "godfather.mp4"     14 "$BACKEND_VIDEOS"
create_dummy_file "comedy.mp4"         8 "$BACKEND_VIDEOS"
create_dummy_file "mystery.mp4"        9 "$BACKEND_VIDEOS"
create_dummy_file "paris.mp4"          9 "$BACKEND_VIDEOS"
create_dummy_file "space.mp4"         13 "$BACKEND_VIDEOS"
create_dummy_file "warrior.mp4"       11 "$BACKEND_VIDEOS"
create_dummy_file "secrets.mp4"       10 "$BACKEND_VIDEOS"

echo "✅ Backend video files ready"
echo ""

# ===========================
# Week 6 CDN test files (file besar untuk memperlihatkan perbedaan network I/O)
# 5 MB per file - cukup besar untuk terlihat di docker stats
# ===========================
echo "📺 Creating CDN test files (Week 6)..."
CDN_FILES="$PROJECT_ROOT/week6/files"

create_dummy_file "test-video.mp4"  5 "$CDN_FILES"
create_dummy_file "sample-1.mp4"    5 "$CDN_FILES"
create_dummy_file "sample-2.mp4"    5 "$CDN_FILES"
create_dummy_file "sample-3.mp4"    5 "$CDN_FILES"

# Buat juga file index.html sederhana agar health check Nginx bisa jalan
cat > "$CDN_FILES/index.html" << 'HTMLEOF'
<!DOCTYPE html>
<html>
<head><title>StreamFix CDN Origin</title></head>
<body>
<h1>StreamFix CDN Origin Server</h1>
<p>Files available:</p>
<ul>
  <li><a href="/test-video.mp4">test-video.mp4 (5MB)</a></li>
  <li><a href="/sample-1.mp4">sample-1.mp4 (5MB)</a></li>
  <li><a href="/sample-2.mp4">sample-2.mp4 (5MB)</a></li>
  <li><a href="/sample-3.mp4">sample-3.mp4 (5MB)</a></li>
</ul>
</body>
</html>
HTMLEOF

echo "✅ CDN test files ready"
echo ""

# ===========================
# Tampilkan summary
# ===========================
echo "📊 File listing:"
echo ""
echo "Backend videos ($BACKEND_VIDEOS):"
ls -lh "$BACKEND_VIDEOS/"
echo ""
echo "CDN test files ($CDN_FILES):"
ls -lh "$CDN_FILES/"
echo ""

echo "================================================"
echo "   Test Data Setup Complete! 🎉"
echo "================================================"
echo ""
echo "File yang dibuat:"
echo "  - $(ls $BACKEND_VIDEOS/*.mp4 2>/dev/null | wc -l) video files di backend/videos/"
echo "  - $(ls $CDN_FILES/*.mp4 2>/dev/null | wc -l) file di week6/files/ (untuk CDN demo)"
echo ""
echo "Langkah selanjutnya:"
echo "  1. Deploy stack:  bash scripts/deploy.sh"
echo "  2. CDN demo:      docker compose -f week6/docker-compose-cdn.yml up -d"
echo "  3. Load test W1:  k6 run week1/load-test-week1.js"
echo "  4. Load test W6:  k6 run week6/load-test-week6.js"
echo ""
