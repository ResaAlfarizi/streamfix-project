const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// Get user playlists (always in Shard 1 with users)
router.get('/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;

    const result = await query(
      0,
      `SELECT p.*, COUNT(pi.video_id) as video_count
       FROM playlists p
       LEFT JOIN playlist_items pi ON p.id = pi.playlist_id
       WHERE p.user_id = $1
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      playlists: result.rows
    });
  } catch (error) {
    console.error('Get playlists error:', error);
    res.status(500).json({ error: 'Failed to fetch playlists' });
  }
});

// Create playlist
router.post('/', async (req, res) => {
  try {
    const { userId, name, description } = req.body;

    const result = await query(
      0,
      'INSERT INTO playlists (user_id, name, description) VALUES ($1, $2, $3) RETURNING *',
      [userId, name, description]
    );

    res.status(201).json({
      success: true,
      playlist: result.rows[0]
    });
  } catch (error) {
    console.error('Create playlist error:', error);
    res.status(500).json({ error: 'Failed to create playlist' });
  }
});

// Add video to playlist
router.post('/:playlistId/videos', async (req, res) => {
  try {
    const { playlistId } = req.params;
    const { videoId } = req.body;

    const result = await query(
      0,
      'INSERT INTO playlist_items (playlist_id, video_id) VALUES ($1, $2) RETURNING *',
      [playlistId, videoId]
    );

    res.status(201).json({
      success: true,
      item: result.rows[0]
    });
  } catch (error) {
    console.error('Add to playlist error:', error);
    res.status(500).json({ error: 'Failed to add video to playlist' });
  }
});

// Remove video from playlist
router.delete('/:playlistId/videos/:videoId', async (req, res) => {
  try {
    const { playlistId, videoId } = req.params;

    await query(
      0,
      'DELETE FROM playlist_items WHERE playlist_id = $1 AND video_id = $2',
      [playlistId, videoId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Remove from playlist error:', error);
    res.status(500).json({ error: 'Failed to remove video from playlist' });
  }
});

module.exports = router;
