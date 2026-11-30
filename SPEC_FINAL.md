# ✅ SPESIFIKASI FINAL - LAPTOP TEMAN (8GB RAM)

## 🖥️ **Hardware Specifications:**

| Komponen | Spesifikasi |
|----------|-------------|
| **CPU** | Intel Core i5-12450H (8 cores, 12 threads) |
| **RAM** | **8 GB DDR4** ← Sesuai laptop temen |
| **Storage** | 512 GB SSD |
| **OS** | Windows 11 |

---

## 💾 **Alokasi RAM Virtual Machines:**

| Node | Role | RAM | IP Address |
|------|------|-----|------------|
| **Node 1** | Manager | **2.0 GB** (2048 MB) | 192.168.56.102 |
| **Node 2** | Worker | **1.5 GB** (1536 MB) | 192.168.56.105 |
| **Node 3** | Worker | **1.5 GB** (1536 MB) | 192.168.56.106 |
| **TOTAL VM** | | **5.0 GB** | |
| **Host Remaining** | Windows + Tools | **~3 GB** | |

---

## ⚙️ **CPU Allocation:**

| Node | vCPU |
|------|------|
| Node 1 | 2 cores |
| Node 2 | 2 cores |
| Node 3 | 2 cores |
| **TOTAL** | **6 vCPU** (dari 8 cores fisik) |

---

## 🎯 **Ports:**

| Service | Port |
|---------|------|
| **Frontend Web** | **8081** ← Port utama (diubah dari 8080) |
| Backend API | 3001 (internal) |
| PostgreSQL Shard 1 | 5432 (internal) |
| PostgreSQL Shard 2 | 5432 (internal) |
| Redis Cache | 6379 (internal) |
| Media Origin | 8082 |
| Media Edge (CDN) | 8083 |

---

## 📊 **Resource Limits (Docker):**

**Per Container:**
- CPU: 0.5 (50% of 1 core)
- Memory: 256 MiB

**Ini akan mencegah:**
- ❌ Container memakan semua CPU
- ❌ Container memakan semua RAM
- ✅ Host Windows tetap responsive

---

## ⚠️ **PENTING - Tips untuk RAM 8GB:**

### **Sebelum Jalankan Demo:**

**1. Tutup aplikasi berat:**
```
❌ Google Chrome (atau batasi 1-2 tab)
❌ Visual Studio Code
❌ Game
❌ Video editor
❌ Aplikasi streaming (Spotify, Netflix)
```

**2. Yang boleh jalan:**
```
✅ VirtualBox dengan 3 VM
✅ 1 Browser dengan max 3-4 tab
✅ 1-2 Terminal/CMD
✅ File Explorer
✅ k6 (load testing tool)
```

**3. Monitor RAM Usage:**
```
Task Manager (Ctrl+Shift+Esc) → Performance → Memory
Pastikan usage < 95%
```

---

## 🚀 **Cara Jalankan:**

### **1. Create VMs dengan Spek Ini:**

**Node 1:**
```
Name: streamfix-node1
RAM: 2048 MB (2 GB)
CPU: 2 vCPU
Disk: 20 GB
IP: 192.168.56.102
```

**Node 2:**
```
Name: streamfix-node2
RAM: 1536 MB (1.5 GB)  ← Penting! Bukan 1024
CPU: 2 vCPU
Disk: 20 GB
IP: 192.168.56.105
```

**Node 3:**
```
Name: streamfix-node3
RAM: 1536 MB (1.5 GB)  ← Penting! Bukan 1024
CPU: 2 vCPU
Disk: 20 GB
IP: 192.168.56.106
```

---

### **2. Deploy Aplikasi:**

```bash
# Di Node 1
cd ~/streamfix-project
docker build -t streamfix-frontend:latest ./frontend
docker build -t streamfix-backend:latest ./backend
bash scripts/setup-test-data.sh
docker stack deploy -c docker-compose.yml streamfix
```

---

### **3. Akses Aplikasi:**

**Browser (Windows):**
```
http://192.168.56.102:8081
```

**Health Check:**
```bash
curl http://192.168.56.102:8081/health
```

---

## 📈 **Expected Performance:**

**Dengan RAM 8GB:**
- ✅ Semua service bisa jalan
- ✅ Load test 1-1000 VU bisa jalan (mungkin sedikit lebih lambat dari laptop 16GB)
- ⚠️ Perlu tutup aplikasi lain
- ⚠️ Jangan buka terlalu banyak tab browser

**Jika Lag:**
1. Kurangi VU load test (1000 → 500 VU)
2. Restart VM
3. Tutup semua aplikasi Windows yang tidak perlu
4. Restart laptop (clear RAM)

---

## ✅ **Files Yang Sudah Updated ke 8GB:**

- ✅ `README.md` - Spek hardware
- ✅ `SUMMARY.md` - Alokasi VM
- ✅ `GETTING_STARTED.md` - Spek & warning
- ✅ `SETUP_VM.md` - RAM 2GB + 1.5GB + 1.5GB
- ✅ `DEPLOYMENT_GUIDE.md` - Spek 8GB dengan warning
- ✅ `docker-compose.yml` - Port 8081

---

## 🎓 **Kesimpulan:**

**Semua sudah disesuaikan untuk laptop temen dengan:**
- ✅ CPU: i5-12450H (8 cores)
- ✅ RAM: 8 GB
- ✅ VM: 2GB + 1.5GB + 1.5GB = 5GB total
- ✅ Port: 8081 (bukan 8080)

**Siap untuk testing & demo!** 🚀

---

**Created:** 2024
**For:** Laptop Teman (8GB RAM)
**Status:** ✅ READY
