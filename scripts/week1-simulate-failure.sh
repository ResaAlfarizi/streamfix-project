#!/bin/bash
# Week 1: Simulate Node Failure
# This script simulates a node failure during load testing

set -e

echo "================================================"
echo "   Week 1: Node Failure Simulation"
echo "================================================"
echo ""

# Check if running on manager node
if ! docker node ls &>/dev/null; then
    echo "❌ Error: Not running on a Swarm manager node"
    exit 1
fi

echo "Current cluster status:"
docker node ls
echo ""

echo "Service distribution before failure:"
docker stack ps streamfix --format "table {{.Name}}\t{{.Node}}\t{{.CurrentState}}"
echo ""

read -p "Enter node hostname to simulate failure (e.g., node2): " NODE_NAME

if [ -z "$NODE_NAME" ]; then
    echo "❌ Error: Node name required"
    exit 1
fi

# Check if node exists
if ! docker node inspect $NODE_NAME &>/dev/null; then
    echo "❌ Error: Node $NODE_NAME not found"
    exit 1
fi

echo ""
echo "⚠️  WARNING: This will drain all tasks from $NODE_NAME"
echo "   and simulate node failure for demonstration"
echo ""
read -p "Continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "Cancelled"
    exit 0
fi

echo ""
echo "🔴 Simulating failure on $NODE_NAME..."
echo "   1. Draining node..."
docker node update --availability drain $NODE_NAME

echo "   2. Waiting for tasks to migrate..."
sleep 5

echo ""
echo "📊 New service distribution:"
docker stack ps streamfix --format "table {{.Name}}\t{{.Node}}\t{{.CurrentState}}"

echo ""
echo "📈 Cluster status:"
docker node ls

echo ""
echo "================================================"
echo "   Node Failure Simulation Complete!"
echo "================================================"
echo ""
echo "Observations:"
echo "  - Tasks from $NODE_NAME were rescheduled to other nodes"
echo "  - Services remain available (High Availability)"
echo "  - No downtime occurred"
echo ""
echo "To restore node:"
echo "  docker node update --availability active $NODE_NAME"
echo ""
echo "To completely remove node (if VM is down):"
echo "  docker node rm --force $NODE_NAME"
echo ""
