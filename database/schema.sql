-- Notely database schema (MySQL 8).
-- The backend creates these tables automatically on first start (Sequelize sync), so running this
-- file is optional. It is the reference for reviewers and for setting up the database by hand.

CREATE DATABASE IF NOT EXISTS notes_app
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE notes_app;

CREATE TABLE IF NOT EXISTS users (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL,
  password    VARCHAR(255) NOT NULL COMMENT 'bcrypt hash, never the plain password',
  created_at  DATETIME NOT NULL,
  updated_at  DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE = InnoDB;

CREATE TABLE IF NOT EXISTS notes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  title       VARCHAR(255) NOT NULL DEFAULT 'Untitled',
  content     LONGTEXT NOT NULL COMMENT 'sanitised rich-text HTML',
  color       VARCHAR(20) NOT NULL DEFAULT 'default',
  is_pinned   TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL,
  updated_at  DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_notes_user_pinned_updated (user_id, is_pinned, updated_at),
  CONSTRAINT fk_notes_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE = InnoDB;

-- Handy checks:
--   SHOW TABLES;
--   DESCRIBE users;
--   DESCRIBE notes;
--   SELECT id, name, email, password FROM users;   -- password column holds a bcrypt hash
