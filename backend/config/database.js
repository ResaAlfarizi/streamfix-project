const { Pool } = require('pg');

// Shard Router - Hash-based sharding
// video_id mod 2 -> Shard 1 (mod 0) atau Shard 2 (mod 1)
function getShardForVideo(videoId) {
  const hash = parseInt(videoId) || 0;
  return hash % 2; // Returns 0 or 1
}

// Shard 1 Connection Pool
const shard1Pool = new Pool({
  host: process.env.DB_SHARD1_HOST || 'localhost',
  port: process.env.DB_SHARD1_PORT || 5432,
  database: process.env.DB_SHARD1_NAME || 'streamfix_shard1',
  user: process.env.DB_SHARD1_USER || 'streamfix',
  password: process.env.DB_SHARD1_PASSWORD || 'streamfix_password',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Shard 2 Connection Pool
const shard2Pool = new Pool({
  host: process.env.DB_SHARD2_HOST || 'localhost',
  port: process.env.DB_SHARD2_PORT || 5432,
  database: process.env.DB_SHARD2_NAME || 'streamfix_shard2',
  user: process.env.DB_SHARD2_USER || 'streamfix',
  password: process.env.DB_SHARD2_PASSWORD || 'streamfix_password',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Get pool based on shard number
function getPool(shardNumber) {
  return shardNumber === 0 ? shard1Pool : shard2Pool;
}

// Get pool based on video ID
function getPoolForVideo(videoId) {
  const shardNumber = getShardForVideo(videoId);
  return getPool(shardNumber);
}

// Query wrapper with error handling
async function query(shardNumber, text, params) {
  const pool = getPool(shardNumber);
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log(`[Shard ${shardNumber}] Query executed in ${duration}ms`);
    return res;
  } catch (error) {
    console.error(`[Shard ${shardNumber}] Query error:`, error);
    throw error;
  }
}

// Query both shards (for catalog listing)
async function queryAllShards(text, params) {
  try {
    const [shard1Result, shard2Result] = await Promise.all([
      shard1Pool.query(text, params),
      shard2Pool.query(text, params)
    ]);
    
    // Merge results
    return {
      rows: [...shard1Result.rows, ...shard2Result.rows],
      rowCount: shard1Result.rowCount + shard2Result.rowCount
    };
  } catch (error) {
    console.error('Error querying all shards:', error);
    throw error;
  }
}

// Health check
async function checkHealth() {
  try {
    await Promise.all([
      shard1Pool.query('SELECT 1'),
      shard2Pool.query('SELECT 1')
    ]);
    return { healthy: true, shards: [1, 2] };
  } catch (error) {
    console.error('Database health check failed:', error);
    return { healthy: false, error: error.message };
  }
}

module.exports = {
  shard1Pool,
  shard2Pool,
  getShardForVideo,
  getPool,
  getPoolForVideo,
  query,
  queryAllShards,
  checkHealth
};
