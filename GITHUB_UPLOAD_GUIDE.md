# 📤 Panduan Upload StreamFix ke GitHub

## 🎯 Langkah-langkah Upload ke GitHub

### **Step 1: Buat Repository Baru di GitHub**

1. **Login ke GitHub:** https://github.com
2. **Klik tombol "+" (kanan atas) → New repository**
3. **Isi form:**
   - Repository name: `streamfix-project` (atau nama lain)
   - Description: `StreamFix - On-Premise Streaming Platform with Docker Swarm`
   - Visibility: **Public** (atau Private jika mau)
   - ❌ **JANGAN centang** "Add a README file" (karena sudah ada)
   - ❌ **JANGAN centang** ".gitignore" dan "license" (karena sudah ada)
4. **Klik "Create repository"**

---

### **Step 2: Inisialisasi Git di Project Folder**

**Buka Git Bash atau PowerShell di folder project:**

```bash
# Navigate ke folder project
cd "C:\Users\resa alfarizi\OneDrive\Resaaaaa\Semester 5\CC\Streamfix\streamfix-project"

# Check apakah sudah ada git
git status
```

**Jika belum ada git (error "not a git repository"):**

```bash
# Inisialisasi git
git init

# Set username dan email (ganti dengan akun GitHub kamu)
git config user.name "Resa Alfarizi"
git config user.email "your-email@example.com"
```

---

### **Step 3: Add Files ke Git**

```bash
# Add semua file
git add .

# Check status (harus ada banyak file "new file")
git status

# Commit pertama
git commit -m "Initial commit: StreamFix On-Premise Streaming Platform"
```

---

### **Step 4: Connect ke GitHub Repository**

**Copy URL repository dari GitHub (ada di halaman repository kamu):**
- Format HTTPS: `https://github.com/[username]/streamfix-project.git`
- Format SSH: `git@github.com:[username]/streamfix-project.git`

**Gunakan HTTPS (lebih mudah untuk pertama kali):**

```bash
# Add remote repository (ganti [username] dengan username GitHub kamu)
git remote add origin https://github.com/[username]/streamfix-project.git

# Verify
git remote -v
```

---

### **Step 5: Push ke GitHub**

```bash
# Push ke GitHub (branch main)
git push -u origin main
```

**Jika error "branch main tidak ada", coba:**
```bash
# Rename branch master ke main
git branch -M main

# Push lagi
git push -u origin main
```

**Jika diminta login:**
- Username: GitHub username kamu
- Password: **GitHub Personal Access Token** (bukan password akun!)
  
**Cara buat Personal Access Token:**
1. GitHub → Settings (kanan atas) → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token (classic)
3. Pilih scopes: `repo` (full control)
4. Generate token → **Copy token** (simpan baik-baik, hanya muncul sekali!)
5. Paste token sebagai password saat `git push`

---

### **Step 6: Verify Upload**

**Buka browser, ke repository GitHub kamu:**
```
https://github.com/[username]/streamfix-project
```

**Harus tampil semua folder dan file:**
- ✅ backend/
- ✅ frontend/
- ✅ database/
- ✅ week1/ sampai week6/
- ✅ docker-compose.yml
- ✅ README.md
- ✅ Dan semua file lainnya (~62 files)

---

## 📋 Cara Teman Kamu Clone Repository

**Setelah upload berhasil, kasih link ini ke teman kamu:**

```
https://github.com/[username]/streamfix-project
```

**Teman kamu tinggal:**

1. **Install Git di Windows:**
   - Download: https://git-scm.com/download/win
   - Install dengan default settings

2. **Clone repository:**
   ```bash
   # Buka Git Bash atau PowerShell
   cd D:\Projects\  # atau folder lain
   
   git clone https://github.com/[username]/streamfix-project.git
   cd streamfix-project
   ```

3. **Ikuti `README_GITHUB.md` untuk setup selanjutnya**

---

## 🔄 Update Repository (Jika Ada Perubahan)

**Jika kamu update file dan mau push lagi:**

```bash
# Check perubahan
git status

# Add file yang berubah
git add .

# Atau add file spesifik
git add backend/server.js

# Commit dengan message
git commit -m "Update: fix database connection"

# Push ke GitHub
git push
```

---

## 📝 Tips GitHub

### **1. Buat README.md yang Menarik**
- File `README.md` adalah halaman depan repository
- Sudah ada yang lengkap, tapi bisa tambahkan:
  - Badge/shields (Build Status, License, dll)
  - Screenshot aplikasi
  - Video demo (upload ke YouTube, embed link)

### **2. Tambahkan LICENSE**
Jika mau open source, tambahkan file `LICENSE`:
```bash
# MIT License (paling umum untuk educational project)
# Copy dari: https://opensource.org/licenses/MIT
```

### **3. Gunakan .gitignore**
Sudah ada `.gitignore` yang proper, pastikan tidak upload:
- ❌ `node_modules/`
- ❌ `.env` files
- ❌ `volumes/` (database data)
- ❌ File video besar (*.mp4)

### **4. Branches untuk Development**
Jika mau develop fitur baru:
```bash
# Buat branch baru
git checkout -b feature/nama-fitur

# Develop di branch ini
# Commit dan push
git push -u origin feature/nama-fitur

# Merge ke main setelah selesai (via Pull Request di GitHub)
```

---

## 🆘 Troubleshooting

### **Error: "Permission denied (publickey)"**
**Solusi:** Gunakan HTTPS, bukan SSH
```bash
git remote set-url origin https://github.com/[username]/streamfix-project.git
```

### **Error: "Failed to push some refs"**
**Solusi:** Pull dulu sebelum push
```bash
git pull origin main --rebase
git push
```

### **Error: "Large files warning"**
**Solusi:** Jangan commit file video besar
```bash
# Remove dari staging
git rm --cached backend/videos/*.mp4

# Add ke .gitignore
echo "*.mp4" >> .gitignore
git add .gitignore
git commit -m "Ignore video files"
```

### **Lupa Personal Access Token**
**Solusi:** Buat token baru di GitHub Settings → Developer settings

---

## ✅ Checklist Sebelum Push

- [ ] `.gitignore` sudah ada dan proper
- [ ] Tidak ada file `.env` dengan credentials
- [ ] Tidak ada file video besar (*.mp4)
- [ ] `README.md` sudah lengkap
- [ ] Semua file penting sudah ada
- [ ] Git commit message jelas

---

## 🎓 Git Commands Cheatsheet

```bash
# Status
git status                    # Check perubahan

# Add & Commit
git add .                     # Add semua file
git add file.js               # Add file spesifik
git commit -m "message"       # Commit dengan message

# Push & Pull
git push                      # Push ke remote
git pull                      # Pull dari remote

# Branch
git branch                    # List branches
git checkout -b new-branch    # Buat branch baru
git checkout main             # Switch ke branch main

# Remote
git remote -v                 # List remote
git remote add origin <url>   # Add remote
git remote remove origin      # Remove remote

# Log
git log                       # History commits
git log --oneline             # History singkat
```

---

**Selesai! Repository siap dishare ke teman!** 🚀

**Link repository kamu nanti:**
```
https://github.com/[username]/streamfix-project
```

Kasih link ini ke teman, mereka tinggal `git clone` dan ikuti `README_GITHUB.md`!
