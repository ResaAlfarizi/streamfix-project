# Setup Virtual Machine untuk StreamFix

## Spesifikasi Hardware Host (Laptop yang digunakan)
- **CPU**: Intel Core i5-12450H (8 cores, 12 threads)
- **RAM**: 8 GB DDR4
- **Storage**: 512 GB SSD
- **OS**: Windows 11

> **Catatan alokasi RAM**: 5 GB total dialokasikan ke VM (2 GB + 1.5 GB + 1.5 GB).
> Sisa ~3 GB untuk Windows host, hypervisor VirtualBox, dan proses OS lainnya.
> **Pastikan tutup aplikasi berat (Chrome, VSCode, dll) saat menjalankan demo untuk performa optimal.**

## Alokasi Virtual Machine

### Node 1 (Manager)
- **IP**: 192.168.56.102
- **vCPU**: 2 cores
- **RAM**: 2 GB (2048 MB)
- **Storage**: 20 GB
- **Role**: Swarm Manager, Control Plane

### Node 2 (Worker)
- **IP**: 192.168.56.105
- **vCPU**: 2 cores
- **RAM**: 1.5 GB (1536 MB)
- **Storage**: 20 GB
- **Role**: Worker Node

### Node 3 (Worker)
- **IP**: 192.168.56.106
- **vCPU**: 2 cores
- **RAM**: 1.5 GB (1536 MB)
- **Storage**: 20 GB
- **Role**: Worker Node

## Setup VirtualBox

### 1. Download & Install
```bash
# Download VirtualBox dari https://www.virtualbox.org/
# Download Ubuntu Server 22.04 LTS ISO
```

### 2. Buat Network Host-Only Adapter
1. VirtualBox → File → Host Network Manager
2. Create new adapter: `vboxnet0`
3. IPv4 Address: `192.168.56.1`
4. IPv4 Network Mask: `255.255.255.0`
5. Enable DHCP Server (optional)

### 3. Buat VM Node 1 (Manager)

#### Konfigurasi VM
```
Name: streamfix-node1
Type: Linux
Version: Ubuntu (64-bit)
Memory: 2048 MB
CPU: 2 cores
Storage: 20 GB (Dynamically allocated)
```

#### Network Settings
- Adapter 1: NAT (untuk internet)
- Adapter 2: Host-Only Adapter (vboxnet0)

#### Install Ubuntu Server
1. Boot dari ISO Ubuntu Server 22.04
2. Install OpenSSH Server
3. Set hostname: `node1`
4. Create user: `streamfix`

#### Konfigurasi Network
```bash
sudo nano /etc/netplan/00-installer-config.yaml
```

```yaml
network:
  version: 2
  ethernets:
    enp0s3:  # NAT adapter
      dhcp4: true
    enp0s8:  # Host-Only adapter
      addresses:
        - 192.168.56.102/24
      nameservers:
        addresses: [8.8.8.8, 8.8.4.4]
```

Apply configuration:
```bash
sudo netplan apply
```

#### Install Docker
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add user to docker group
sudo usermod -aG docker $USER

# Enable Docker service
sudo systemctl enable docker
sudo systemctl start docker

# Verify
docker --version
```

### 4. Clone VM untuk Node 2 & 3

#### Clone Node 1 → Node 2
1. VirtualBox → Right-click Node 1 → Clone
2. Name: `streamfix-node2`
3. MAC Address Policy: Generate new MAC addresses
4. Clone type: Full clone

#### Update Node 2 Configuration
```bash
# SSH into Node 2
ssh streamfix@192.168.56.105

# Change hostname
sudo hostnamectl set-hostname node2

# Update network configuration
sudo nano /etc/netplan/00-installer-config.yaml
```

Change IP to `192.168.56.105`:
```yaml
network:
  version: 2
  ethernets:
    enp0s3:
      dhcp4: true
    enp0s8:
      addresses:
        - 192.168.56.105/24
```

```bash
sudo netplan apply
sudo reboot
```

#### Repeat for Node 3
- IP: `192.168.56.106`
- Hostname: `node3`
- RAM: 1536 MB (1.5 GB)

### 5. Verify Network Connectivity

Dari Node 1:
```bash
ping 192.168.56.105  # Node 2
ping 192.168.56.106  # Node 3
```

Dari Windows Host:
```bash
ping 192.168.56.102  # Node 1
ping 192.168.56.105  # Node 2
ping 192.168.56.106  # Node 3
```

## Initialize Docker Swarm

### Node 1 (Manager)
```bash
ssh streamfix@192.168.56.102

# Initialize Swarm
docker swarm init --advertise-addr 192.168.56.102

# Output akan menampilkan command untuk join worker nodes
# Example:
# docker swarm join --token SWMTKN-1-xxxxx 192.168.56.102:2377
```

### Node 2 & 3 (Workers)
```bash
# SSH ke Node 2
ssh streamfix@192.168.56.105

# Join swarm (gunakan token dari Node 1)
docker swarm join --token SWMTKN-1-xxxxx 192.168.56.102:2377
```

Repeat for Node 3.

### Verify Swarm Cluster
```bash
# Di Node 1
docker node ls
```

Expected output:
```
ID                            HOSTNAME   STATUS    AVAILABILITY   MANAGER STATUS
abc123...   *                 node1      Ready     Active         Leader
def456...                     node2      Ready     Active         
ghi789...                     node3      Ready     Active         
```

## Add Node Labels (Optional)

```bash
docker node update --label-add name=node1 node1
docker node update --label-add name=node2 node2
docker node update --label-add name=node3 node3
```

## Clone Project Repository

```bash
# Di Node 1
cd ~
git clone <repository-url> streamfix-project
cd streamfix-project
```

Atau copy files menggunakan SCP dari Windows:
```bash
scp -r C:\path\to\streamfix-project streamfix@192.168.56.102:~/
```

## Next Steps

Lanjut ke `DEPLOYMENT_GUIDE.md` untuk deploy aplikasi StreamFix ke cluster.

## Troubleshooting

### VM tidak bisa ping ke host
```bash
# Check firewall di Windows
# Allow VirtualBox Host-Only Network di Windows Firewall
```

### Docker Swarm join failed
```bash
# Check ports 2377, 7946, 4789
sudo ufw allow 2377/tcp
sudo ufw allow 7946/tcp
sudo ufw allow 7946/udp
sudo ufw allow 4789/udp
```

### VM terlalu lambat
- Reduce memory allocation jika host RAM terbatas
- Enable VT-x/AMD-V di BIOS
- Use SSD for VM storage
