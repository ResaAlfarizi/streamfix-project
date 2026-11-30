const redis = require('redis');

// Redis client configuration
const redisClient = redis.createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        console.error('Redis: Max reconnection attempts reached');
        return new Error('Redis: Too many retries');
      }
      return retries * 100; // Reconnect after retries * 100ms
    }
  }
});

// Error handling
redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('Redis: Connected successfully');
});

redisClient.on('reconnecting', () => {
  console.log('Redis: Reconnecting...');
});

// Connect to Redis
(async () => {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error('Redis: Connection failed:', error);
  }
})();

// Cache helper functions
const cache = {
  // Get cached data
  async get(key) {
    try {
      const data = await redisClient.get(key);
      if (data) {
        console.log(`Cache HIT: ${key}`);
        return JSON.parse(data);
      }
      console.log(`Cache MISS: ${key}`);
      return null;
    } catch (error) {
      console.error(`Cache GET error (${key}):`, error);
      return null;
    }
  },

  // Set cache with TTL (default 60 seconds)
  async set(key, value, ttl = 60) {
    try {
      await redisClient.setEx(key, ttl, JSON.stringify(value));
      console.log(`Cache SET: ${key} (TTL: ${ttl}s)`);
      return true;
    } catch (error) {
      console.error(`Cache SET error (${key}):`, error);
      return false;
    }
  },

  // Delete cache
  async del(key) {
    try {
      await redisClient.del(key);
      console.log(`Cache DEL: ${key}`);
      return true;
    } catch (error) {
      console.error(`Cache DEL error (${key}):`, error);
      return false;
    }
  },

  // Delete pattern (e.g., "video:*")
  async delPattern(pattern) {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(keys);
        console.log(`Cache DEL Pattern: ${pattern} (${keys.length} keys)`);
      }
      return true;
    } catch (error) {
      console.error(`Cache DEL Pattern error (${pattern}):`, error);
      return false;
    }
  },

  // Check if Redis is connected
  isConnected() {
    return redisClient.isOpen;
  }
};

module.exports = { redisClient, cache };
