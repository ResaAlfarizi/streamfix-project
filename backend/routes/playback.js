const express = require('express');
const router = express.Router();
const { getPoolForVideo } = require('../config/database');
const fs = require('fs');
const path = require('path');

// Week 4: Graceful degradation - jika backend mati, endpoint ini tidak tersedia
// Frontend harus menangani dengan peringatan yang baik

// Start playback session (logging & analytics)
router.post('/start', async (req, res) => {
  try {
    const { videoId, userId } = req.body;

    // Get video metadata from correct shard
    const pool = getPoolForVideo(videoId);
    const videoResult = await pool.query(
      'SELECT id, title, video_url, duration FROM videos WHERE id = $1',
      [videoId]
    );

    if (videoResult.rows.length === 0) {
      return res.status(404).json({ 
        error: 'Video not found',
        message: 'The requested video is not available' 
      });
    }

    const video = videoResult.rows[0];

    // Log playback event (analytics)
    await pool.query(
      'INSERT INTO playback_logs (user_id, video_id, started_at) VALUES ($1, $2, NOW())',
      [userId, videoId]
    );

    res.json({
      success: true,
      playback: {
        videoId: video.id,
        title: video.title,
        streamUrl: `/api/playback/stream/${videoId}`,
        duration: video.duration
      }
    });
  } catch (error) {
    console.error('Playback start error:', error);
    
    // Week 4: Graceful error response
    res.status(503).json({ 
      error: 'Playback service temporarily unavailable',
      message: 'Please try again in a few moments',
      canBrowse: true // Frontend knows catalog still works
    });
  }
});

// Stream video (adaptive streaming simulation)
router.get('/stream/:videoId', async (req, res) => {
  try {
    const videoId = req.params.videoId;

    // Get video info from correct shard
    const pool = getPoolForVideo(videoId);
    const result = await pool.query(
      'SELECT video_url FROM videos WHERE id = $1',
      [videoId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Video not found' });
    }

    const videoPath = path.join(
      process.env.MEDIA_PATH || '/app/videos',
      result.rows[0].video_url
    );

    // Check if file exists
    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ error: 'Video file not found' });
    }

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    // Support for HTTP Range requests (video seeking)
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;
      const file = fs.createReadStream(videoPath, { start, end });

      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      // Full video
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };

      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    console.error('Stream error:', error);
    res.status(500).json({ error: 'Streaming failed' });
  }
});

// Update playback progress (for resume functionality)
router.post('/progress', async (req, res) => {
  try {
    const { userId, videoId, currentTime, duration } = req.body;

    const pool = getPoolForVideo(videoId);
    await pool.query(
      `INSERT INTO playback_progress (user_id, video_id, current_time, duration, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, video_id) 
       DO UPDATE SET current_time = $3, updated_at = NOW()`,
      [userId, videoId, currentTime, duration]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Progress update error:', error);
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

// Get playback progress
router.get('/progress/:userId/:videoId', async (req, res) => {
  try {
    const { userId, videoId } = req.params;

    const pool = getPoolForVideo(videoId);
    const result = await pool.query(
      'SELECT current_time, duration FROM playback_progress WHERE user_id = $1 AND video_id = $2',
      [userId, videoId]
    );

    if (result.rows.length === 0) {
      return res.json({ success: true, progress: null });
    }

    res.json({
      success: true,
      progress: result.rows[0]
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ error: 'Failed to get progress' });
  }
});

module.exports = router;
