#!/bin/bash
# StreamFix Database Backup Script
# Runs daily backup untuk kedua shards

BACKUP_DIR="/backup"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "[$(date)] Starting backup process..."

# Backup Shard 1
echo "[$(date)] Backing up Shard 1..."
PGPASSWORD=$POSTGRES_PASSWORD pg_basebackup \
  -h $SHARD1_HOST \
  -U $POSTGRES_USER \
  -D "$BACKUP_DIR/shard1_$TIMESTAMP" \
  -Ft -z -Xs -P

if [ $? -eq 0 ]; then
  echo "[$(date)] ✓ Shard 1 backup completed"
else
  echo "[$(date)] ✗ Shard 1 backup failed"
fi

# Backup Shard 2
echo "[$(date)] Backing up Shard 2..."
PGPASSWORD=$POSTGRES_PASSWORD pg_basebackup \
  -h $SHARD2_HOST \
  -U $POSTGRES_USER \
  -D "$BACKUP_DIR/shard2_$TIMESTAMP" \
  -Ft -z -Xs -P

if [ $? -eq 0 ]; then
  echo "[$(date)] ✓ Shard 2 backup completed"
else
  echo "[$(date)] ✗ Shard 2 backup failed"
fi

# Cleanup old backups (keep last 7 days)
echo "[$(date)] Cleaning up old backups..."
find "$BACKUP_DIR" -name "shard*" -type d -mtime +7 -exec rm -rf {} \;

echo "[$(date)] Backup process completed"
echo "----------------------------------------"
