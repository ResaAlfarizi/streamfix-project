-- StreamFix Database Initialization Script
-- Combined schema for Shard 1 & Shard 2

-- ===============================
-- USERS TABLE (Shard 1 only)
-- ===============================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);

-- ===============================
-- VIDEOS TABLE (Distributed across shards)
-- Shard key: video_id % 2
-- ===============================
CREATE TABLE IF NOT EXISTS videos (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    duration INT NOT NULL, -- in seconds
    thumbnail_url VARCHAR(500),
    video_url VARCHAR(500) NOT NULL,
    genre VARCHAR(50),
    rating DECIMAL(3,1) DEFAULT 0.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_videos_genre ON videos(genre);
CREATE INDEX idx_videos_rating ON videos(rating);
CREATE INDEX idx_videos_created_at ON videos(created_at);

-- ===============================
-- PLAYLISTS TABLE
-- ===============================
CREATE TABLE IF NOT EXISTS playlists (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_playlists_user_id ON playlists(user_id);

-- ===============================
-- PLAYLIST ITEMS TABLE
-- ===============================
CREATE TABLE IF NOT EXISTS playlist_items (
    id SERIAL PRIMARY KEY,
    playlist_id INT NOT NULL,
    video_id INT NOT NULL,
    position INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(playlist_id, video_id)
);

CREATE INDEX idx_playlist_items_playlist_id ON playlist_items(playlist_id);
CREATE INDEX idx_playlist_items_video_id ON playlist_items(video_id);

-- ===============================
-- FAVORITES TABLE
-- ===============================
CREATE TABLE IF NOT EXISTS favorites (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    video_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, video_id)
);

CREATE INDEX idx_favorites_user_id ON favorites(user_id);
CREATE INDEX idx_favorites_video_id ON favorites(video_id);

-- ===============================
-- PLAYBACK LOGS TABLE (Analytics)
-- ===============================
CREATE TABLE IF NOT EXISTS playback_logs (
    id SERIAL PRIMARY KEY,
    user_id INT,
    video_id INT NOT NULL,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    duration_watched INT -- in seconds
);

CREATE INDEX idx_playback_logs_user_id ON playback_logs(user_id);
CREATE INDEX idx_playback_logs_video_id ON playback_logs(video_id);
CREATE INDEX idx_playback_logs_started_at ON playback_logs(started_at);

-- ===============================
-- PLAYBACK PROGRESS TABLE (Resume feature)
-- ===============================
CREATE TABLE IF NOT EXISTS playback_progress (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    video_id INT NOT NULL,
    current_time INT NOT NULL, -- in seconds
    duration INT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, video_id)
);

CREATE INDEX idx_playback_progress_user_id ON playback_progress(user_id);

-- ===============================
-- SAMPLE DATA
-- ===============================

-- Users (Shard 1 only)
INSERT INTO users (username, email, password) VALUES
('demo', 'demo@streamfix.com', '$2a$10$XQnZfG7E2.8bYPW5VGPxVOYQYjZ1YPH0tZzZQZZZZZZZZZZZZZZZZ'),
('john_doe', 'john@example.com', '$2a$10$XQnZfG7E2.8bYPW5VGPxVOYQYjZ1YPH0tZzZQZZZZZZZZZZZZZZZ'),
('jane_smith', 'jane@example.com', '$2a$10$XQnZfG7E2.8bYPW5VGPxVOYQYjZ1YPH0tZzZQZZZZZZZZZZZZZZZ')
ON CONFLICT (username) DO NOTHING;

-- Sample videos (will be distributed across shards by id % 2)
INSERT INTO videos (title, description, duration, thumbnail_url, video_url, genre, rating) VALUES
('The Matrix Revisited', 'Follow Neo as he discovers the truth about reality', 8520, 'https://via.placeholder.com/300x200?text=Matrix', 'matrix.mp4', 'Action', 8.7),
('Comedy Night Live', 'Stand-up comedy special featuring top comedians', 5400, 'https://via.placeholder.com/300x200?text=Comedy', 'comedy.mp4', 'Comedy', 7.9),
('Mystery at Midnight', 'A detective investigates a series of mysterious events', 7200, 'https://via.placeholder.com/300x200?text=Mystery', 'mystery.mp4', 'Thriller', 8.2),
('Love in Paris', 'A romantic story set in the beautiful city of Paris', 6900, 'https://via.placeholder.com/300x200?text=Paris', 'paris.mp4', 'Romance', 7.5),
('Space Odyssey 2026', 'Journey through the cosmos in this sci-fi adventure', 9600, 'https://via.placeholder.com/300x200?text=Space', 'space.mp4', 'Sci-Fi', 8.9),
('The Last Warrior', 'An epic battle for survival', 8100, 'https://via.placeholder.com/300x200?text=Warrior', 'warrior.mp4', 'Action', 8.4),
('Laugh Factory', 'Hilarious comedy sketches and pranks', 4800, 'https://via.placeholder.com/300x200?text=Laugh', 'laugh.mp4', 'Comedy', 7.8),
('Dark Secrets', 'Uncover the hidden truths behind closed doors', 7800, 'https://via.placeholder.com/300x200?text=Secrets', 'secrets.mp4', 'Drama', 8.1),
('Ocean Deep', 'Explore the wonders beneath the waves', 5700, 'https://via.placeholder.com/300x200?text=Ocean', 'ocean.mp4', 'Documentary', 8.6),
('City Lights', 'Life in the bustling metropolis', 6300, 'https://via.placeholder.com/300x200?text=City', 'city.mp4', 'Drama', 7.7)
ON CONFLICT DO NOTHING;

-- ===============================
-- REPLICATION CONFIGURATION
-- (Executed separately for replication setup)
-- ===============================

-- Enable streaming replication
-- ALTER SYSTEM SET wal_level = 'replica';
-- ALTER SYSTEM SET max_wal_senders = 3;
-- ALTER SYSTEM SET wal_keep_size = '64MB';

-- Create replication user (run on primary)
-- CREATE USER replicator WITH REPLICATION ENCRYPTED PASSWORD 'replicator_password';

-- ===============================
-- MAINTENANCE FUNCTIONS
-- ===============================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_videos_updated_at BEFORE UPDATE ON videos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_playlists_updated_at BEFORE UPDATE ON playlists
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Success message
DO $$
BEGIN
    RAISE NOTICE '✅ StreamFix database initialized successfully';
END $$;
