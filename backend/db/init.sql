-- =====================================================
--  DATABASE: clone_spoty
--  Eseguito automaticamente da Docker al primo avvio del container Postgres
--  (montato in /docker-entrypoint-initdb.d). Il database "clone_spoty"
--  viene creato da Postgres tramite la variabile POSTGRES_DB.
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS play_history   CASCADE;
DROP TABLE IF EXISTS favorites      CASCADE;
DROP TABLE IF EXISTS playlist_songs CASCADE;
DROP TABLE IF EXISTS playlists      CASCADE;
DROP TABLE IF EXISTS songs          CASCADE;
DROP TABLE IF EXISTS users          CASCADE;

-- =====================================================
--  UTENTI
-- =====================================================
CREATE TABLE users (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    avatar_url      VARCHAR(500),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- =====================================================
--  CANZONI (il file .mp3 sta su disco, qui solo il percorso)
-- =====================================================
CREATE TABLE songs (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title             VARCHAR(200) NOT NULL,
    artist            VARCHAR(200) NOT NULL,
    album             VARCHAR(200),
    genre             VARCHAR(50),
    duration_seconds  INTEGER CHECK (duration_seconds > 0),
    file_name         VARCHAR(255) NOT NULL,
    file_path         VARCHAR(500) NOT NULL UNIQUE,
    file_size_bytes   BIGINT       NOT NULL CHECK (file_size_bytes > 0),
    mime_type         VARCHAR(50)  NOT NULL DEFAULT 'audio/mpeg',
    cover_url         VARCHAR(500),
    uploaded_by       INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    play_count        INTEGER      NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_mp3 CHECK (mime_type = 'audio/mpeg' AND file_name ILIKE '%.mp3')
);

-- =====================================================
--  PLAYLIST
-- =====================================================
CREATE TABLE playlists (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    description  TEXT,
    is_public    BOOLEAN      NOT NULL DEFAULT FALSE,
    user_id      INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE playlist_songs (
    playlist_id  INTEGER     NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    song_id      INTEGER     NOT NULL REFERENCES songs(id)     ON DELETE CASCADE,
    position     INTEGER     NOT NULL,
    added_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (playlist_id, song_id),
    UNIQUE (playlist_id, position)
);

-- =====================================================
--  PREFERITI
-- =====================================================
CREATE TABLE favorites (
    user_id   INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    song_id   INTEGER     NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    liked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, song_id)
);

-- =====================================================
--  CRONOLOGIA ASCOLTI
-- =====================================================
CREATE TABLE play_history (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    song_id    INTEGER     NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    played_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================
--  INDICI E TRIGGER
-- =====================================================
CREATE INDEX idx_songs_uploaded_by   ON songs(uploaded_by);
CREATE INDEX idx_songs_title         ON songs(LOWER(title));
CREATE INDEX idx_songs_artist        ON songs(LOWER(artist));
CREATE INDEX idx_playlists_user      ON playlists(user_id);
CREATE INDEX idx_history_user_date   ON play_history(user_id, played_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =====================================================
--  DATI DI PROVA  (password di tutti gli utenti: Password123!)
-- =====================================================
INSERT INTO users (username, email, password_hash) VALUES
('mario_rossi',   'mario.rossi@example.com',   crypt('Password123!', gen_salt('bf', 10))),
('giulia_bianchi','giulia.bianchi@example.com',crypt('Password123!', gen_salt('bf', 10))),
('luca_verdi',    'luca.verdi@example.com',    crypt('Password123!', gen_salt('bf', 10))),
('test_user',     'test@example.com',          crypt('Password123!', gen_salt('bf', 10)));

-- NB: questi file .mp3 non esistono davvero: lo stream restituirà 404 finché non li carichi
INSERT INTO songs (title, artist, album, genre, duration_seconds, file_name, file_path, file_size_bytes, uploaded_by, play_count) VALUES
('Notte d''Estate',     'I Lampioni',       'Luci di Città',   'Pop',        215, 'notte_estate.mp3',     'uploads/songs/seed_notte_estate.mp3',      5160000, 1, 42),
('Strade Vuote',        'I Lampioni',       'Luci di Città',   'Pop',        198, 'strade_vuote.mp3',     'uploads/songs/seed_strade_vuote.mp3',      4752000, 1, 17),
('Midnight Drive',      'Neon Waves',       'Synth Horizon',   'Synthwave',  264, 'midnight_drive.mp3',   'uploads/songs/seed_midnight_drive.mp3',    6336000, 2, 88),
('Electric Sunset',     'Neon Waves',       'Synth Horizon',   'Synthwave',  231, 'electric_sunset.mp3',  'uploads/songs/seed_electric_sunset.mp3',   5544000, 2, 53),
('Pioggia Lenta',       'Marta Sole',       NULL,              'Acustico',   187, 'pioggia_lenta.mp3',    'uploads/songs/seed_pioggia_lenta.mp3',     4488000, 2, 9),
('Rock the Block',      'The Iron Cats',    'Loud & Proud',    'Rock',       242, 'rock_the_block.mp3',   'uploads/songs/seed_rock_the_block.mp3',    5808000, 3, 120),
('Fuoco Lento',         'The Iron Cats',    'Loud & Proud',    'Rock',       276, 'fuoco_lento.mp3',      'uploads/songs/seed_fuoco_lento.mp3',       6624000, 3, 64),
('Lo-Fi Study Session', 'Chill Bot',        'Beats to Relax',  'Lo-Fi',      180, 'lofi_study.mp3',       'uploads/songs/seed_lofi_study.mp3',        4320000, 3, 230),
('Coffee Morning',      'Chill Bot',        'Beats to Relax',  'Lo-Fi',      165, 'coffee_morning.mp3',   'uploads/songs/seed_coffee_morning.mp3',    3960000, 4, 31),
('Jazz al Tramonto',    'Quartetto Blu',    'Sere Milanesi',   'Jazz',       312, 'jazz_tramonto.mp3',    'uploads/songs/seed_jazz_tramonto.mp3',     7488000, 4, 12);

INSERT INTO playlists (name, description, is_public, user_id) VALUES
('Preferite di Mario',  'Le mie canzoni del momento',     TRUE,  1),
('Viaggio in macchina', 'Synthwave per guidare di notte', TRUE,  2),
('Studio',              'Concentrazione massima',         FALSE, 3),
('Relax serale',        NULL,                             FALSE, 4);

-- Playlist e preferiti contengono solo brani caricati dallo stesso utente
-- (mario: 1-2, giulia: 3-5, luca: 6-8, test_user: 9-10)
INSERT INTO playlist_songs (playlist_id, song_id, position) VALUES
(1, 1, 1), (1, 2, 2),
(2, 3, 1), (2, 4, 2), (2, 5, 3),
(3, 8, 1), (3, 6, 2),
(4, 10, 1), (4, 9, 2);

INSERT INTO favorites (user_id, song_id) VALUES
(1, 1),
(2, 3), (2, 4),
(3, 6), (3, 8),
(4, 9);

INSERT INTO play_history (user_id, song_id, played_at) VALUES
(1, 3, NOW() - INTERVAL '2 hours'),
(1, 6, NOW() - INTERVAL '1 hour'),
(1, 1, NOW() - INTERVAL '10 minutes'),
(2, 4, NOW() - INTERVAL '1 day'),
(2, 3, NOW() - INTERVAL '3 hours'),
(3, 8, NOW() - INTERVAL '30 minutes'),
(4, 10, NOW() - INTERVAL '5 minutes');
