#!/bin/bash
set -e
echo "🔄 Updating ApprovaX360 Frontend..."
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Default web server directory (adjust if different)
WEB_DIR="${WEB_DIR:-/var/www/html}"
FRONTEND_DIR="$(cd "$(dirname "$0")" && pwd)"

if [ ! -d .git ]; then
    echo -e "${RED}❌ Error: Not a git repository!${NC}"
    exit 1
fi

echo -e "${YELLOW}📥 Pulling latest changes from GitHub...${NC}"
git pull origin main

echo -e "${YELLOW}📦 Installing/updating dependencies...${NC}"
npm install

echo -e "${YELLOW}🏗️  Building application...${NC}"
npm run build

if [ ! -d "dist" ]; then
    echo -e "${RED}❌ Error: Build failed - dist folder not found!${NC}"
    exit 1
fi

echo -e "${YELLOW}📋 Copying build files to web server directory...${NC}"
echo -e "${YELLOW}   Source: ${FRONTEND_DIR}/dist${NC}"
echo -e "${YELLOW}   Destination: ${WEB_DIR}${NC}"

# Create backup of current deployment
if [ -d "${WEB_DIR}" ] && [ "$(ls -A ${WEB_DIR} 2>/dev/null)" ]; then
    BACKUP_DIR="${WEB_DIR}.backup.$(date +%Y%m%d_%H%M%S)"
    echo -e "${YELLOW}💾 Creating backup at: ${BACKUP_DIR}${NC}"
    sudo cp -r "${WEB_DIR}" "${BACKUP_DIR}" || {
        echo -e "${YELLOW}⚠️  Could not create backup (may need sudo permissions)${NC}"
    }
fi

# Copy new build files
echo -e "${YELLOW}📤 Copying files...${NC}"
sudo rm -rf "${WEB_DIR}"/* "${WEB_DIR}"/.[!.]* "${WEB_DIR}"/..?* 2>/dev/null || true
sudo cp -r dist/* "${WEB_DIR}/" || {
    echo -e "${RED}❌ Error: Failed to copy files. You may need to run with sudo or adjust permissions.${NC}"
    echo -e "${YELLOW}   Manual command: sudo cp -r ${FRONTEND_DIR}/dist/* ${WEB_DIR}/${NC}"
    exit 1
}

# Set proper permissions
echo -e "${YELLOW}🔐 Setting permissions...${NC}"
sudo chown -R www-data:www-data "${WEB_DIR}" 2>/dev/null || sudo chown -R nginx:nginx "${WEB_DIR}" 2>/dev/null || {
    echo -e "${YELLOW}⚠️  Could not set ownership (may need to adjust based on your web server user)${NC}"
}

echo ""
echo -e "${GREEN}✨ Frontend deployment completed successfully!${NC}"
echo ""
echo "Deployment details:"
echo "  - Build location: ${FRONTEND_DIR}/dist"
echo "  - Web server directory: ${WEB_DIR}"
if [ -n "${BACKUP_DIR}" ]; then
    echo "  - Backup location: ${BACKUP_DIR}"
fi
echo ""
echo "To customize the web server directory, set WEB_DIR environment variable:"
echo "  WEB_DIR=/path/to/your/web/dir ./update-frontend.sh"

