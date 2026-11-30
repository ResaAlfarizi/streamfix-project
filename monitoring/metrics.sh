#!/bin/bash
# StreamFix Metrics Collection Script
# Week 2: Monitoring CPU, Memory, Network for all services

echo "==========================================="
echo "   StreamFix Monitoring Dashboard"
echo "   $(date '+%Y-%m-%d %H:%M:%S')"
echo "==========================================="
echo ""

# Check if running in Swarm mode
if ! docker info 2>/dev/null | grep -q "Swarm: active"; then
    echo "❌ Docker Swarm is not active!"
    exit 1
fi

echo "📊 Docker Swarm Status:"
echo "-------------------------------------------"
docker node ls
echo ""

echo "🚀 Services Status:"
echo "-------------------------------------------"
docker service ls
echo ""

echo "📈 Service Replicas Detail:"
echo "-------------------------------------------"
docker service ps streamfix_frontend --format "table {{.Name}}\t{{.Node}}\t{{.CurrentState}}"
echo ""
docker service ps streamfix_backend --format "table {{.Name}}\t{{.Node}}\t{{.CurrentState}}"
echo ""

echo "💻 Container Stats (Real-time):"
echo "-------------------------------------------"
docker stats --no-stream --format "table {{.Container}}\t{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}\t{{.BlockIO}}"
echo ""

echo "🔍 Frontend Service Metrics:"
echo "-------------------------------------------"
FRONTEND_CPU=$(docker stats --no-stream --format "{{.CPUPerc}}" $(docker ps -q -f "name=streamfix_frontend") 2>/dev/null | tr -d '%' | awk '{s+=$1} END {if (NR>0) printf "%.2f", s/NR; else print "0"}')
FRONTEND_REPLICAS=$(docker service inspect streamfix_frontend --format='{{.Spec.Mode.Replicated.Replicas}}' 2>/dev/null || echo "0")
echo "Current Replicas: $FRONTEND_REPLICAS"
echo "Average CPU: ${FRONTEND_CPU}%"
echo ""

echo "🗄️  Database Shard Status:"
echo "-------------------------------------------"
docker service ps streamfix_postgres-shard1-primary --format "Shard 1 Primary: {{.CurrentState}} on {{.Node}}" 2>/dev/null || echo "Shard 1 Primary: Not running"
docker service ps streamfix_postgres-shard2-primary --format "Shard 2 Primary: {{.CurrentState}} on {{.Node}}" 2>/dev/null || echo "Shard 2 Primary: Not running"
echo ""

echo "📦 Redis Cache Status:"
echo "-------------------------------------------"
docker service ps streamfix_redis --format "Redis: {{.CurrentState}} on {{.Node}}" 2>/dev/null || echo "Redis: Not running"
echo ""

echo "🌐 Network Overlay:"
echo "-------------------------------------------"
docker network inspect streamfix-net --format='Name: {{.Name}}
Driver: {{.Driver}}
Containers: {{len .Containers}}' 2>/dev/null || echo "Network not found"
echo ""

echo "📝 Recent Logs (Last 10 lines):"
echo "-------------------------------------------"
echo "Frontend:"
docker service logs --tail 5 streamfix_frontend 2>/dev/null | tail -5
echo ""
echo "Backend:"
docker service logs --tail 5 streamfix_backend 2>/dev/null | tail -5
echo ""

echo "✅ Monitoring completed at $(date '+%Y-%m-%d %H:%M:%S')"
