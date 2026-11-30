#!/bin/bash
# StreamFix Deployment Script
# Deploy stack to Docker Swarm cluster

set -e  # Exit on error

echo "================================================"
echo "   StreamFix Deployment Script"
echo "================================================"
echo ""

# Check if running on manager node
if ! docker node ls &>/dev/null; then
    echo "❌ Error: Not running on a Swarm manager node"
    exit 1
fi

# Check if docker-compose.yml exists
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ Error: docker-compose.yml not found"
    echo "Please run this script from project root"
    exit 1
fi

echo "🔍 Checking Docker Swarm status..."
docker node ls
echo ""

# Build images
echo "🔨 Building Docker images..."
echo ""

echo "Building Frontend..."
docker build -t streamfix-frontend:latest -f frontend/Dockerfile frontend/

echo "Building Backend..."
docker build -t streamfix-backend:latest -f backend/Dockerfile backend/

echo ""
echo "✅ Images built successfully"
echo ""

# Create overlay network if not exists
echo "🌐 Creating overlay network..."
docker network create --driver overlay --attachable streamfix-net 2>/dev/null || echo "Network already exists"
echo ""

# Deploy stack
echo "🚀 Deploying StreamFix stack..."
docker stack deploy -c docker-compose.yml streamfix

echo ""
echo "⏳ Waiting for services to start..."
sleep 10
echo ""

# Show service status
echo "📊 Service Status:"
docker stack services streamfix
echo ""

echo "📦 Container Distribution:"
docker stack ps streamfix --format "table {{.Name}}\t{{.Node}}\t{{.CurrentState}}"
echo ""

echo "================================================"
echo "   StreamFix Deployed Successfully! 🎉"
echo "================================================"
echo ""
echo "Access URLs:"
echo "  - Frontend: http://192.168.56.102:8080"
echo "  - Media Origin: http://192.168.56.102:8082"
echo "  - Media Edge: http://192.168.56.102:8083"
echo ""
echo "Monitoring:"
echo "  docker stack ps streamfix"
echo "  docker service logs streamfix_frontend"
echo "  docker stats"
echo ""
echo "To remove stack:"
echo "  docker stack rm streamfix"
echo ""
