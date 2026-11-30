-- StreamFix Database Schema - Shard 1
-- Stores: Users, User-related data, Videos with video_id mod 2 = 0

-- Users table (always in Shard 1)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Videos table (Shard 1: video_id mod 2 = 0)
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

-- Playlists (user-related, in Shard 1)
CREATE TABLE IF NOT EXISTS playlists (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Playlist items
CREATE TABLE IF NOT EXISTS playlist_items (
    id SERIAL PRIMARY KEY,
    playlist_id INTEGER REFERENCES playlists(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(playlist_id, video_id)
);

-- Favorites (user-related, in Shard 1)
CREATE TABLE IF NOT EXISTS favorites (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, video_id)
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
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    video_id INTEGER NOT NULL,
    current_time INTEGER, -- in seconds
    duration INTEGER,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, video_id)
);

-- Indexes for performance
CREATE INDEX idx_videos_genre ON videos(genre);
CREATE INDEX idx_videos_rating ON videos(rating DESC);
CREATE INDEX idx_playlists_user ON playlists(user_id);
CREATE INDEX idx_favorites_user ON favorites(user_id);
CREATE INDEX idx_playback_logs_video ON playback_logs(video_id);
CREATE INDEX idx_playback_progress_user_video ON playback_progress(user_id, video_id);

-- Sample data for Shard 1 (video_id mod 2 = 0: even IDs)
INSERT INTO videos (id, title, description, duration, thumbnail_url, video_url, genre, rating) VALUES
(2, 'The Matrix Reloaded', 'Neo and the rebellion continue their fight against the machines', 8280, 'https://via.placeholder.com/300x200/333/fff?text=Matrix+Reloaded', 'matrix-reloaded.mp4', 'Action', 7.2),
(4, 'Inception', 'A thief who steals corporate secrets through dream-sharing technology', 8880, 'https://via.placeholder.com/300x200/333/fff?text=Inception', 'inception.mp4', 'Thriller', 8.8),
(6, 'The Dark Knight', 'Batman faces the Joker in a battle for Gotham City', 9120, 'https://via.placeholder.com/300x200/333/fff?text=Dark+Knight', 'dark-knight.mp4', 'Action', 9.0),
(8, 'Interstellar', 'Explorers travel through a wormhole in space', 10140, 'https://via.placeholder.com/300x200/333/fff?text=Interstellar', 'interstellar.mp4', 'Sci-Fi', 8.6),
(10, 'The Shawshank Redemption', 'Two imprisoned men bond over years', 8520, 'https://via.placeholder.com/300x200/333/fff?text=Shawshank', 'shawshank.mp4', 'Drama', 9.3),
(12, 'Pulp Fiction', 'The lives of two mob hitmen intersect', 9240, 'https://via.placeholder.com/300x200/333/fff?text=Pulp+Fiction', 'pulp-fiction.mp4', 'Crime', 8.9),
(14, 'Fight Club', 'An insomniac office worker forms an underground fight club', 8340, 'https://via.placeholder.com/300x200/333/fff?text=Fight+Club', 'fight-club.mp4', 'Drama', 8.8),
(16, 'The Lord of the Rings', 'A meek Hobbit embarks on a journey to destroy a powerful ring', 10680, 'https://via.placeholder.com/300x200/333/fff?text=LOTR', 'lotr.mp4', 'Fantasy', 8.9)
ON CONFLICT (id) DO NOTHING;

-- Sample user
INSERT INTO users (username, email, password) VALUES
('demo_user', 'demo@streamfix.com', '$2a$10$rKjvS8YQHzYQZ8YQHzYQHzYQHzYQHzYQHzYQHzYQHzYQHzYQ') -- password: demo123
ON CONFLICT (username) DO NOTHING;

-- Set sequence for videos to avoid conflicts
SELECT setval('videos_id_seq', (SELECT MAX(id) FROM videos) + 1);
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users) + 1);

-- Grant privileges
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO streamfix;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO streamfix;
