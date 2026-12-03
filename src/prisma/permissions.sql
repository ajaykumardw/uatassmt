-- Manual permission tables for agency -> training partner -> training center grants.
-- Run this file manually in the application database.
-- NOTE: The existing `users` table uses MyISAM in this project. MySQL/InnoDB
-- cannot create foreign keys that reference MyISAM tables, so `user_id` and
-- `granted_by` are indexed but intentionally do not have foreign keys.

CREATE TABLE IF NOT EXISTS `permission` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `permission_key` VARCHAR(100) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `module` VARCHAR(50) NOT NULL,
  `description` VARCHAR(255) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permission_permission_key_key` (`permission_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_permission` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `permission_key` VARCHAR(100) NOT NULL,
  `granted_by` INT NULL,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_permission_user_id_permission_key_key` (`user_id`, `permission_key`),
  KEY `user_permission_user_id_idx` (`user_id`),
  KEY `user_permission_permission_key_idx` (`permission_key`),
  KEY `user_permission_granted_by_idx` (`granted_by`),
  CONSTRAINT `user_permission_permission_key_fkey`
    FOREIGN KEY (`permission_key`) REFERENCES `permission` (`permission_key`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `permission` (`permission_key`, `name`, `module`, `description`)
VALUES
  ('batch', 'Batch Module', 'batch', 'Manage batches and candidates'),
  ('report', 'Report Module', 'report', 'View assessment reports')
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `module` = VALUES(`module`),
  `description` = VALUES(`description`);
