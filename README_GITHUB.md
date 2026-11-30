# 📦 Cara Clone dan Setup StreamFix dari GitHub

## 🎯 Quick Start untuk Teman yang Mau Clone

### **Step 1: Clone Repository**

```bash
# Clone project
git clone https://github.com/[username]/streamfix-project.git
cd streamfix-project
```

### **Step 2: Verifikasi File**

Pastikan semua folder dan file ada:
```bash
ls -la
```

Harus ada:
- ✅ `backend/` - Backend Express API
- ✅ `frontend/` - Frontend Nginx
- ✅ `database/` - SQL schemas
- ✅ `week1/` sampai `week6/` - Demo materials
- ✅ `docker-compose.yml` - Main Swarm stack
- ✅ `README.md` - Dokumentasi utama

### **Step 3: Baca Dokumentasi**

**WAJIB BACA (urutan):**
1. `README.md` - Arsitektur overview
2. `SETUP_VM.md` - Setup VirtualBox + 3 VM
3. `DEPLOYMENT_GUIDE.md` - Deploy aplikasi
4. `QUICK_START.md` - Cheatsheet demo per week

### **Step 4: Setup Environment**

**Di Laptop kamu (Windows 11):**

1. **Install VirtualBox:**
   - Download: https://www.virtualbox.org/
   - Install dengan default settings

2. **Download Ubuntu Server 22.04 ISO:**
   - Download: https://ubuntu.com/download/server
   - Simpan di folder yang mudah diingat

3. **Install k6 (Load Testing):**
   ```powershell
   # PowerShell as Admin
   choco install k6 -y
   # Atau download manual dari https://github.com/grafana/k6/releases
   ```

4. **Install WinSCP (untuk transfer file):**
   - Download: https://winscp.net/

### **Step 5: Setup Virtual Machines**

**Ikuti `SETUP_VM.md` untuk buat 3 VM:**
- Node 1 (Manager): 192.168.56.102 - 2 vCPU, 2 GB RAM
- Node 2 (Worker): 192.168.56.105 - 2 vCPU, 1.5 GB RAM
- Node 3 (Worker): 192.168.56.106 - 2 vCPU, 1.5 GB RAM

### **Step 6: Transfer Project ke Node 1**

**Cara 1: Git Clone di VM (Recommended)**
```bash
# Di Node 1 (setelah install git)
sudo apt install git -y
git clone https://github.com/[username]/streamfix-project.git
cd streamfix-project
```

**Cara 2: WinSCP (jika tidak ada git)**
1. Buka WinSCP
2. Connect ke: `192.168.56.102` (Node 1)
3. Username: `streamfix`, Password: `streamfix123`
4. Drag folder `streamfix-project` dari Windows ke VM

### **Step 7: Deploy Aplikasi**

**Di Node 1:**
```bash
cd ~/streamfix-project

# Build images
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest ./backend

# Setup test data
bash scripts/setup-test-data.sh

# Deploy stack
docker stack deploy -c docker-compose.yml streamfix

# Wait for all services
watch docker service ls
# Tunggu sampai semua X/X (3/3, 2/2, 1/1, dll)
```

### **Step 8: Test Aplikasi**

**Di Windows, buka browser:**
```
http://192.168.56.102:8080
```

Jika muncul UI StreamFix dengan katalog video → **✅ Sukses!**

### **Step 9: Jalankan Demo Mingguan**

Ikuti `QUICK_START.md` untuk command lengkap tiap week.

**Example Week 1:**
```bash
# Di Windows
cd streamfix-project
k6 run week1/load-test-week1.js

# Di Node 1 (saat load test berjalan)
bash scripts/week1-simulate-failure.sh
```

---

## 📋 Spesifikasi Laptop yang Dibutuhkan

| Komponen | Minimum |
|----------|---------|
| CPU | Intel Core i5 (8 cores) atau setara |
| RAM | **8 GB** (5 GB untuk VM, 3 GB untuk host) |
| Storage | 100 GB free space |
| OS | Windows 10/11 |
| Virtualization | VT-x/AMD-V enabled di BIOS |

> ⚠️ **Penting:** Tutup aplikasi berat (Chrome, games, dll) saat demo!

---

## 🎓 Weekly Demo Checklist

- [ ] Week 1: Disaster Recovery (Node failure)
- [ ] Week 2: Auto-Scaling (1 → 1000 VU)
- [ ] Week 3: Resource Limits (Docker cgroups)
- [ ] Week 4: Partial Failure (Backend down)
- [ ] Week 5: Redis Caching (A/B testing)
- [ ] Week 6: CDN Simulation (Origin vs Edge)

---

## 🆘 Troubleshooting

| Problem | Solution |
|---------|----------|
| VM tidak bisa ping | Check Host-Only Network di VirtualBox |
| Swarm join failed | Allow ports: 2377, 7946, 4789 |
| Service tidak start | `docker service logs <service>` |
| RAM tidak cukup | Tutup aplikasi lain |

---

## 📚 Dokumentasi Lengkap

| File | Deskripsi |
|------|-----------|
| `README.md` | Arsitektur & overview |
| `SETUP_VM.md` | Setup VirtualBox step-by-step |
| `DEPLOYMENT_GUIDE.md` | Deploy aplikasi |
| `QUICK_START.md` | Command cheatsheet demo |
| `GETTING_STARTED.md` | Panduan mulai dari nol |
| `SUMMARY.md` | Ringkasan & Q&A dosen |
| `FINAL_CHECKLIST.md` | Checklist sebelum demo |

---

## 🎥 Recording Demo

**Software:**
- OBS Studio (gratis, recommended)
- Windows Game Bar (Win+G)

**Layout:**
```
┌─────────────────────────────────────┐
│  Browser (http://192.168.56.102)   │
├──────────────┬──────────────────────┤
│ Terminal 1   │ Terminal 2           │
│ docker stats │ k6 run / commands    │
└──────────────┴──────────────────────┘
```

---

## ✅ Project Status

**100% COMPLETE & READY**
- ✅ 62 files implemented
- ✅ Backend API lengkap (5 routes)
- ✅ Frontend SPA responsive
- ✅ Database sharding (2 shards)
- ✅ Redis caching
- ✅ Docker Swarm stack
- ✅ 6 weekly demos dengan load tests
- ✅ Dokumentasi lengkap

---

## 🚀 Expected Results

| Week | Metrik | Target |
|------|--------|--------|
| W1 | Failover time | < 30s |
| W2 | Response drop | > 90% |
| W3 | CPU cap | ≤ 50% |
| W4 | Hard 500 errors | 0 |
| W5 | Cache avg time | < 100ms |
| W6 | Origin offload | > 95% |

---

**Developed by:** Resa Alfarizi & Team  
**Course:** Cloud Computing  
**Type:** Educational On-Premise Streaming Platform  
**Tech Stack:** Docker Swarm, Node.js, PostgreSQL, Redis, Nginx

**Good luck dengan demo!** 🎓🚀
