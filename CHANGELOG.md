# 📝 Changelog - StreamFix Project

## [1.1.0] - 2026-11-30

### 🔄 Updated for GitHub & Friend's Laptop

#### Hardware Specs Updated
- **Changed from:** Intel Core i5-1235U, 16GB RAM, 477GB SSD
- **Changed to:** Intel Core i5-12450H, 8GB RAM, 512GB SSD
- **Reason:** Project akan dijalankan di laptop teman dengan spek sesuai desain arsitektur

#### VM Allocation Adjusted
- **Node 1 (Manager):** 2 GB RAM (unchanged)
- **Node 2 (Worker):** 1 GB → **1.5 GB RAM** (increased)
- **Node 3 (Worker):** 1 GB → **1.5 GB RAM** (increased)
- **Total VM:** 4 GB → **5 GB RAM**
- **Host remaining:** ~12 GB → **~3 GB** (tighter, need to close other apps)

#### Documentation Updates
- ✅ `README.md` - Updated hardware specs and VM allocation
- ✅ `SUMMARY.md` - Updated laptop specs
- ✅ `GETTING_STARTED.md` - Updated specs with performance tips
- ✅ `SETUP_VM.md` - Updated RAM allocation and added warnings for 8GB RAM

#### New Files for GitHub
- ✅ `README_GITHUB.md` - Instructions for cloning from GitHub
- ✅ `GITHUB_UPLOAD_GUIDE.md` - Step-by-step guide to upload project to GitHub
- ✅ `QUICK_COMMANDS.md` - Copy-paste cheatsheet for all commands
- ✅ `CHANGELOG.md` - This file

#### Performance Notes Added
- ⚠️ Warning to close heavy applications (Chrome, VSCode) during demos
- ⚠️ Recommendation for optimal performance with 8GB RAM
- ⚠️ Tips for avoiding lag during recording

---

## [1.0.0] - 2026-11-29

### 🎉 Initial Release

#### Complete Implementation
- ✅ Backend API (Express/Node.js) - 15 files
- ✅ Frontend SPA (Nginx) - 3 files
- ✅ Database schemas (PostgreSQL) - 3 files
- ✅ Docker Swarm configuration - 3 files
- ✅ Weekly demo materials (Week 1-6) - 12 files
- ✅ Scripts & utilities - 6 files
- ✅ Documentation - 10 files

#### Features
- ✅ User authentication (JWT)
- ✅ Video catalog with genre filter and search
- ✅ Database sharding (hash mod 2 for video_id)
- ✅ Redis caching with HIT/MISS logging
- ✅ Graceful degradation (Week 4 demo)
- ✅ Auto-scaling script (Week 2 demo)
- ✅ CDN simulation (Week 6 demo)

#### Architecture
- ✅ 3-node Docker Swarm cluster
- ✅ Frontend: 3 replicas (Nginx)
- ✅ Backend: 2 replicas (Express)
- ✅ Database: 2 shards with streaming replication
- ✅ Cache: Redis (Node 1)
- ✅ Backup service (Node 3)

#### Documentation
- ✅ README.md - Architecture overview
- ✅ SETUP_VM.md - VirtualBox setup guide
- ✅ DEPLOYMENT_GUIDE.md - Deployment step-by-step
- ✅ QUICK_START.md - Demo cheatsheet
- ✅ GETTING_STARTED.md - Quick start guide
- ✅ PROJECT_STRUCTURE.md - File structure
- ✅ IMPLEMENTATION_STATUS.md - Complete status
- ✅ SUMMARY.md - Project summary & Q&A
- ✅ FINAL_CHECKLIST.md - Pre-demo checklist

---

## 📋 Version History Summary

| Version | Date | Changes |
|---------|------|---------|
| 1.1.0 | 2026-11-30 | Updated specs for friend's laptop (i5-12450H, 8GB), added GitHub guides |
| 1.0.0 | 2026-11-29 | Initial complete implementation (62 files) |

---

## 🎯 Next Steps (For Users)

1. ✅ Update documentation specs (DONE)
2. 📤 Upload to GitHub (follow `GITHUB_UPLOAD_GUIDE.md`)
3. 👥 Share repository URL with team
4. 🖥️ Setup 3 VMs on friend's laptop
5. 🚀 Deploy and test weekly demos
6. 🎥 Record demonstration videos
7. 📊 Prepare presentation slides

---

## 🔗 Related Files

- **For GitHub Upload:** `GITHUB_UPLOAD_GUIDE.md`
- **For Cloning:** `README_GITHUB.md`
- **For Quick Commands:** `QUICK_COMMANDS.md`
- **For Setup:** `SETUP_VM.md`
- **For Deployment:** `DEPLOYMENT_GUIDE.md`

---

**Project Status:** ✅ 100% COMPLETE & READY FOR GITHUB

**Total Files:** 65 files (62 original + 3 new GitHub guides)

**Maintained by:** Resa Alfarizi & Team  
**Course:** Cloud Computing  
**Institution:** [Your University]  
**Semester:** 5
