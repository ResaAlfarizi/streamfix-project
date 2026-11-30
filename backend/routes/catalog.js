const express = require('express');
const router = express.Router();
const { queryAllShards, getPoolForVideo } = require('../config/database');
const { cache } = require('../config/redis');

// Get all videos from catalog (Week 5: Redis cache)
router.get('/', async (req, res) => {
  try {
    const cacheKey = 'catalog:all';

    // Check Redis cache first (Week 5)
    if (cache.isConnected()) {
      const cachedData = await cache.get(cacheKey);
      if (cachedData) {
        return res.json({
          success: true,
          source: 'cache',
          count: cachedData.length,
          videos: cachedData
        });
      }
    }

    // Cache MISS - Query both shards
    const result = await queryAllShards(
      'SELECT id, title, description, duration, thumbnail_url, video_url, genre, rating, created_at FROM videos ORDER BY created_at DESC'
    );

    // Store in Redis cache with 60s TTL
    if (cache.isConnected()) {
      await cache.set(cacheKey, result.rows, 60);
    }

    res.json({
      success: true,
      source: 'database',
      count: result.rows.length,
      videos: result.rows
    });
  } catch (error) {
    console.error('Catalog error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch catalog',
      fallback: true,
      message: 'Service temporarily unavailable' 
    });
  }
});

// Get video by ID (sharded by video_id)
router.get('/:id', async (req, res) => {
  try {
    const videoId = req.params.id;
    const cacheKey = `video:${videoId}`;

    // Check Redis cache
    if (cache.isConnected()) {
      const cachedData = await cache.get(cacheKey);
      if (cachedData) {
        return res.json({
          success: true,
          source: 'cache',
          video: cachedData
        });
      }
    }

    // Cache MISS - Query correct shard based on video_id
    const pool = getPoolForVideo(videoId);
    const result = await pool.query(
      'SELECT * FROM videos WHERE id = $1',
      [videoId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // Store in Redis cache
    if (cache.isConnected()) {
      await cache.set(cacheKey, result.rows[0], 60);
    }

    res.json({
      success: true,
      source: 'database',
      video: result.rows[0]
    });
  } catch (error) {
    console.error('Get video error:', error);
    res.status(500).json({ error: 'Failed to fetch video' });
  }
});

// Search videos by title or genre
router.get('/search/:query', async (req, res) => {
  try {
    const searchQuery = req.params.query;
    const cacheKey = `search:${searchQuery}`;

    // Check cache
    if (cache.isConnected()) {
      const cachedData = await cache.get(cacheKey);
      if (cachedData) {
        return res.json({
          success: true,
          source: 'cache',
          count: cachedData.length,
          videos: cachedData
        });
      }
    }

    // Search in both shards
    const result = await queryAllShards(
      `SELECT * FROM videos 
       WHERE title ILIKE $1 OR genre ILIKE $1 
       ORDER BY rating DESC LIMIT 20`,
      [`%${searchQuery}%`]
    );

    // Cache results
    if (cache.isConnected()) {
      await cache.set(cacheKey, result.rows, 60);
    }

    res.json({
      success: true,
      source: 'database',
      count: result.rows.length,
      videos: result.rows
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

// Get videos by genre
router.get('/genre/:genre', async (req, res) => {
  try {
    const genre = req.params.genre;
    const cacheKey = `genre:${genre}`;

    // Check cache
    if (cache.isConnected()) {
      const cachedData = await cache.get(cacheKey);
      if (cachedData) {
        return res.json({
          success: true,
          source: 'cache',
          count: cachedData.length,
          videos: cachedData
        });
      }
    }

    // Query both shards
    const result = await queryAllShards(
      'SELECT * FROM videos WHERE genre = $1 ORDER BY rating DESC',
      [genre]
    );

    // Cache results
    if (cache.isConnected()) {
      await cache.set(cacheKey, result.rows, 60);
    }

    res.json({
      success: true,
      source: 'database',
      count: result.rows.length,
      videos: result.rows
    });
  } catch (error) {
    console.error('Genre filter error:', error);
    res.status(500).json({ error: 'Failed to filter by genre' });
  }
});

module.exports = router;
