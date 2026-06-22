CREATE DATABASE IF NOT EXISTS cinema_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cinema_app;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favorites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  kinopoisk_id INT NOT NULL,
  name_ru VARCHAR(255) NOT NULL,
  name_original VARCHAR(255),
  poster_url_preview TEXT,
  year VARCHAR(20),
  rating DECIMAL(3,1) DEFAULT 0,
  type VARCHAR(30) DEFAULT 'FILM',
  genres JSON,
  countries JSON,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_movie (user_id, kinopoisk_id),
  INDEX idx_favorites_user_id (user_id),
  CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_users_email ON users(email);

-- Дополнительные таблицы и поля для подписок и связанных профилей
ALTER TABLE users ADD COLUMN parent_user_id INT NULL;

CREATE TABLE IF NOT EXISTS subscriptions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  plan ENUM('basic','recommended','premium') DEFAULT 'basic',
  trial_active BOOLEAN DEFAULT FALSE,
  trial_ends_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
