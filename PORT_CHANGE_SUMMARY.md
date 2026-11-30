# 🔄 Port Change Summary: 8080 → 8081

## ✅ File Yang Sudah Diubah:

### **1. docker-compose.yml** ✅
```yaml
ports:
  - "8081:80"  # Changed from 8080:80
```

---

## 📝 File Yang Perlu Diubah Manual (Jika Mau Konsisten):

### **Load Test Scripts:**
- `week1/load-test-week1.js` → Ubah `localhost:8080` jadi `localhost:8081`
- `week2/load-test-week2.js` → Ubah `192.168.56.102:8080` jadi `192.168.56.102:8081`
- `week3/load-test-week3.js` → Ubah `192.168.56.102:8080` jadi `192.168.56.102:8081`
- `week4/load-test-week4.js` → Ubah `192.168.56.102:8080` jadi `192.168.56.102:8081`
- `week5/load-test-week5.js` → Ubah `192.168.56.102:8080` jadi `192.168.56.102:8081`

### **Docker Compose Week 3:**
- `week3/docker-compose-week3.yml` → Ubah port `8080:80` jadi `8081:80`

### **Documentation Files (Optional - untuk referensi):**
- `README.md`
- `DEPLOYMENT_GUIDE.md`
- `QUICK_START.md`
- `QUICK_COMMANDS.md`
- Dan dokumentasi lainnya

---

## 🎯 Yang Paling Penting:

**Untuk deployment, yang sudah cukup adalah:**
✅ **docker-compose.yml** sudah diubah ke port 8081

**Untuk load testing, perlu ubah BASE_URL di k6 scripts atau gunakan environment variable:**

```bash
# Cara 1: Ubah langsung di file .js
# Atau

# Cara 2: Pakai environment variable saat run k6
k6 run -e BASE_URL=http://192.168.56.102:8081 week1/load-test-week1.js
```

---

## 🚀 Akses Setelah Deploy:

**Browser:**
```
http://192.168.56.102:8081
```

**Health Check:**
```bash
curl http://192.168.56.102:8081/health
```

**API Catalog:**
```bash
curl http://192.168.56.102:8081/api/catalog
```

---

## ⚠️ Jangan Lupa:

**Jika menggunakan firewall di VM:**
```bash
# Buka port 8081 (ganti dari 8080)
sudo ufw allow 8081/tcp
```

---

**Kesimpulan:** Port utama **sudah diubah** di `docker-compose.yml`. Aplikasi akan jalan di **port 8081**!
