#!/usr/bin/env bash
# ==============================================================================
# Ease & Bloom — AWS EC2 (Ubuntu 24.04 LTS) One-Step Provisioning Script
# Domain: easeandbloom.org / www.easeandbloom.org
# Public IP: 18.134.154.172
# ==============================================================================

set -euo pipefail

echo "=========================================================="
echo "🌸 Ease & Bloom — Ubuntu 24.04 Server Initializer"
echo "=========================================================="

# 1. Verify Root/Sudo
if [ "$EUID" -ne 0 ]; then
  echo "❌ Please run as root or with sudo: sudo bash scripts/ec2-setup.sh"
  exit 1
fi

# 2. Configure 2GB Swapfile (Protects t2/t3 instances from OOM crashes)
if [ ! -f /swapfile ]; then
    echo "💾 [1/6] Allocating 2GB swap space for memory protection..."
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
    echo "vm.swappiness=10" >> /etc/sysctl.conf
    sysctl -p
    echo "✅ Swapfile created and activated."
else
    echo "ℹ️ [1/6] Swap space already exists, skipping."
fi

# 3. Update Apt Packages & Install Essentials
echo "📦 [2/6] Updating system packages and installing prerequisites..."
apt-get update -y
apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    git \
    ufw \
    certbot

# 4. Install Official Docker Engine & Docker Compose Plugin
echo "🐳 [3/6] Setting up official Docker repository and installing Docker..."
install -m 0755 -d /etc/apt/keyrings
if [ ! -f /etc/apt/keyrings/docker.gpg ]; then
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    chmod a+r /etc/apt/keyrings/docker.gpg
fi

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Grant 'ubuntu' non-sudo docker privileges
usermod -aG docker ubuntu || true
systemctl enable docker
systemctl start docker
echo "✅ Docker Engine and Docker Compose installed."

# 5. Configure Firewall (UFW)
echo "🛡️ [4/6] Configuring UFW Firewall..."
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP / ACME Challenge'
ufw allow 443/tcp comment 'HTTPS'
ufw --force enable
echo "✅ Firewall active with ports 22, 80, and 443 open."

# 6. Prepare Certbot ACME Webroot Directory
echo "📁 [5/6] Creating webroot directory for Let's Encrypt challenges..."
mkdir -p /var/www/certbot
chown -R ubuntu:ubuntu /var/www/certbot

echo "=========================================================="
echo "🎉 [6/6] EC2 Server Provisioning Complete!"
echo "=========================================================="
echo ""
echo "Next Steps to Activate SSL & Launch:"
echo "1. Run the initial Certbot SSL command:"
echo "   sudo certbot certonly --standalone -d easeandbloom.org -d www.easeandbloom.org"
echo ""
echo "2. Clone the repository into /home/ubuntu/EASE_AND_BLOOM:"
echo "   git clone https://github.com/Therook-sudo/EASE_AND_BLOOM.git /home/ubuntu/EASE_AND_BLOOM"
echo ""
echo "3. Copy .env into /home/ubuntu/EASE_AND_BLOOM/.env with your DATABASE_URL & JWT_SECRET"
echo ""
echo "4. Start the application:"
echo "   cd /home/ubuntu/EASE_AND_BLOOM"
echo "   docker compose -f docker-compose.prod.yml up -d --build"
echo "=========================================================="
