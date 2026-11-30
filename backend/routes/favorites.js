const express = require('express');
const router = express.Router();
const { query, queryAllShards } = require('../config/database');

// Get user favorites (stored in Shard 1 with users)
router.get('/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;

    // Get favorite video IDs
    const favResult = await query(
      0,
      'SELECT video_id FROM favorites WHERE user_id = $1',
      [userId]
    );

    if (favResult.rows.length === 0) {
      return res.json({
        success: true,
        favorites: []
      });
    }

    const videoIds = favResult.rows.map(row => row.video_id);

    // Get video details from both shards
    const videoResult = await queryAllShards(
      'SELECT * FROM videos WHERE id = ANY($1::int[])',
      [videoIds]
    );

    res.json({
      success: true,
      favorites: videoResult.rows
    });
  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ error: 'Failed to fetch favorites' });
  }
});

// Add to favorites
router.post('/', async (req, res) => {
  try {
    const { userId, videoId } = req.body;

    const result = await query(
      0,
      'INSERT INTO favorites (user_id, video_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING *',
      [userId, videoId]
    );

    res.status(201).json({
      success: true,
      favorite: result.rows[0]
    });
  } catch (error) {
    console.error('Add favorite error:', error);
    res.status(500).json({ error: 'Failed to add favorite' });
  }
});

// Remove from favorites
router.delete('/:userId/:videoId', async (req, res) => {
  try {
    const { userId, videoId } = req.params;

    await query(
      0,
      'DELETE FROM favorites WHERE user_id = $1 AND video_id = $2',
      [userId, videoId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Remove favorite error:', error);
    res.status(500).json({ error: 'Failed to remove favorite' });
  }
});

// Check if video is favorite
router.get('/:userId/:videoId/check', async (req, res) => {
  try {
    const { userId, videoId } = req.params;

    const result = await query(
      0,
      'SELECT 1 FROM favorites WHERE user_id = $1 AND video_id = $2',
      [userId, videoId]
    );

    res.json({
      success: true,
      isFavorite: result.rows.length > 0
    });
  } catch (error) {
    console.error('Check favorite error:', error);
    res.status(500).json({ error: 'Failed to check favorite' });
  }
});

module.exports = router;
