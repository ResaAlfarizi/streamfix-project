/**
 * Week 5: Shard Router Utility
 * Hash-based sharding strategy for distributing videos across PostgreSQL shards
 */

/**
 * Calculate shard number for a given video ID
 * Uses modulo-based hashing: video_id % 2
 * 
 * @param {number|string} videoId - The video ID to shard
 * @returns {number} Shard number (0 or 1)
 */
function getShardForVideo(videoId) {
  const id = parseInt(videoId) || 0;
  return id % 2; // Returns 0 for Shard 1, 1 for Shard 2
}

/**
 * Calculate shard number for a given user ID
 * For user-related data (playlists, favorites, etc.)
 * 
 * @param {number|string} userId - The user ID to shard
 * @returns {number} Shard number (0 or 1)
 */
function getShardForUser(userId) {
  const id = parseInt(userId) || 0;
  return id % 2;
}

/**
 * Get shard name from shard number
 * 
 * @param {number} shardNumber - Shard number (0 or 1)
 * @returns {string} Shard name
 */
function getShardName(shardNumber) {
  return shardNumber === 0 ? 'Shard 1' : 'Shard 2';
}

/**
 * Validate video ID distribution across shards
 * Useful for testing shard balance
 * 
 * @param {Array<number>} videoIds - Array of video IDs
 * @returns {Object} Distribution statistics
 */
function analyzeShardDistribution(videoIds) {
  const distribution = { 0: 0, 1: 0 };
  
  videoIds.forEach(id => {
    const shard = getShardForVideo(id);
    distribution[shard]++;
  });
  
  return {
    shard1: distribution[0],
    shard2: distribution[1],
    total: videoIds.length,
    balanced: Math.abs(distribution[0] - distribution[1]) <= videoIds.length * 0.1 // Within 10%
  };
}

/**
 * Get database environment variables for a specific shard
 * 
 * @param {number} shardNumber - Shard number (0 or 1)
 * @returns {Object} Database configuration
 */
function getShardConfig(shardNumber) {
  if (shardNumber === 0) {
    return {
      host: process.env.DB_SHARD1_HOST || 'localhost',
      port: process.env.DB_SHARD1_PORT || 5432,
      database: process.env.DB_SHARD1_NAME || 'streamfix_shard1',
      user: process.env.DB_SHARD1_USER || 'streamfix',
      password: process.env.DB_SHARD1_PASSWORD || 'streamfix_password'
    };
  } else {
    return {
      host: process.env.DB_SHARD2_HOST || 'localhost',
      port: process.env.DB_SHARD2_PORT || 5432,
      database: process.env.DB_SHARD2_NAME || 'streamfix_shard2',
      user: process.env.DB_SHARD2_USER || 'streamfix',
      password: process.env.DB_SHARD2_PASSWORD || 'streamfix_password'
    };
  }
}

module.exports = {
  getShardForVideo,
  getShardForUser,
  getShardName,
  analyzeShardDistribution,
  getShardConfig
};
