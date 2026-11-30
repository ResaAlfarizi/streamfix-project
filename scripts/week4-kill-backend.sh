#!/bin/bash
# Week 4: Simulate Partial Failure (Backend Down)
# Tests graceful degradation when backend service fails

set -e

echo "================================================"
echo "   Week 4: Partial Failure Simulation"
echo "   (Backend Service Failure)"
echo "================================================"
echo ""

# Check if running on manager node
if ! docker node ls &>/dev/null; then
    echo "❌ Error: Not running on a Swarm manager node"
    exit 1
fi

echo "Current service status:"
docker service ls
echo ""

echo "⚠️  This will scale backend service to 0 replicas"
echo "   Frontend will continue serving catalog (cached)"
echo "   Playback features will show graceful error messages"
echo ""
read -p "Continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Cancelled"
    exit 0
fi

echo ""
echo "🔴 Scaling backend service to 0 replicas..."
docker service scale streamfix_backend=0

echo ""
echo "⏳ Waiting for containers to stop..."
sleep 5

echo ""
echo "📊 Service Status:"
docker service ls

echo ""
echo "📦 Container Status:"
docker stack ps streamfix --filter "desired-state=running"

echo ""
echo "================================================"
echo "   Backend Service Stopped!"
echo "================================================"
echo ""
echo "Expected Behavior:"
echo "  ✅ Frontend still accessible at :8080"
echo "  ✅ Catalog shows cached data (Redis)"
echo "  ⚠️  Playback shows graceful error message"
echo "  ⚠️  Users can still browse, cannot play videos"
echo ""
echo "Test it:"
echo "  curl http://localhost:8080/api/catalog"
echo "  (Should show cached catalog or graceful error)"
echo ""
echo "To restore backend:"
echo "  docker service scale streamfix_backend=2"
echo ""
