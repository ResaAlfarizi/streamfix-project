-- StreamFix Database Schema - Shard 2
-- Stores: Videos with video_id mod 2 = 1

-- Videos table (Shard 2: video_id mod 2 = 1)
CREATE TABLE IF NOT EXISTS videos (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration INTEGER, -- in seconds
    thumbnail_url VARCHAR(500),
    video_url VARCHAR(500), -- relative path
    genre VARCHAR(50),
    rating DECIMAL(3,1),
    views INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Playback logs (analytics)
CREATE TABLE IF NOT EXISTS playback_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    video_id INTEGER NOT NULL,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

-- Playback progress (resume functionality)
CREATE TABLE IF NOT EXISTS playback_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    video_id INTEGER NOT NULL,
    current_time INTEGER, -- in seconds
    duration INTEGER,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, video_id)
);

-- Indexes for performance
CREATE INDEX idx_videos_genre ON videos(genre);
CREATE INDEX idx_videos_rating ON videos(rating DESC);
CREATE INDEX idx_playback_logs_video ON playback_logs(video_id);
CREATE INDEX idx_playback_progress_user_video ON playback_progress(user_id, video_id);

-- Sample data for Shard 2 (video_id mod 2 = 1: odd IDs)
INSERT INTO videos (id, title, description, duration, thumbnail_url, video_url, genre, rating) VALUES
(1, 'The Matrix', 'A computer hacker learns about the true nature of reality', 8160, 'https://via.placeholder.com/300x200/333/fff?text=The+Matrix', 'matrix.mp4', 'Action', 8.7),
(3, 'The Godfather', 'The aging patriarch of an organized crime dynasty transfers control', 10500, 'https://via.placeholder.com/300x200/333/fff?text=Godfather', 'godfather.mp4', 'Crime', 9.2),
(5, 'Forrest Gump', 'The presidencies of Kennedy and Johnson unfold through the perspective of an Alabama man', 8520, 'https://via.placeholder.com/300x200/333/fff?text=Forrest+Gump', 'forrest-gump.mp4', 'Drama', 8.8),
(7, 'The Silence of the Lambs', 'A young FBI cadet seeks advice from a cannibalistic killer', 7080, 'https://via.placeholder.com/300x200/333/fff?text=Silence+Lambs', 'silence-lambs.mp4', 'Thriller', 8.6),
(9, 'The Green Mile', 'The lives of guards on Death Row are affected by one of their charges', 11340, 'https://via.placeholder.com/300x200/333/fff?text=Green+Mile', 'green-mile.mp4', 'Drama', 8.6),
(11, 'Goodfellas', 'The story of Henry Hill and his life in the mob', 8760, 'https://via.placeholder.com/300x200/333/fff?text=Goodfellas', 'goodfellas.mp4', 'Crime', 8.7),
(13, 'The Departed', 'An undercover cop and a mole try to identify each other', 9060, 'https://via.placeholder.com/300x200/333/fff?text=Departed', 'departed.mp4', 'Crime', 8.5),
(15, 'The Prestige', 'Two stage magicians engage in competitive one-upmanship', 7800, 'https://via.placeholder.com/300x200/333/fff?text=Prestige', 'prestige.mp4', 'Mystery', 8.5)
ON CONFLICT (id) DO NOTHING;

-- Set sequence for videos to avoid conflicts
SELECT setval('videos_id_seq', (SELECT MAX(id) FROM videos) + 1);

-- Grant privileges
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO streamfix;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO streamfix;
