-- Oga's Kitchen MySQL 8 / cPanel Database Schema
-- Database: ogas_kitchen

CREATE DATABASE IF NOT EXISTS `ogas_kitchen` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `ogas_kitchen`;

CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(40) NOT NULL DEFAULT 'owner',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `slug` VARCHAR(120) NOT NULL UNIQUE,
  `description` TEXT NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `meals` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(180) NOT NULL UNIQUE,
  `description` TEXT NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL,
  `image_url` VARCHAR(255) NOT NULL DEFAULT '',
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `prep_time_mins` INT NOT NULL DEFAULT 25,
  `spice_level` ENUM('Mild', 'Medium', 'Spicy') NOT NULL DEFAULT 'Medium',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_meals_category` (`category_id`),
  CONSTRAINT `fk_meals_category` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `customers` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `full_name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(32) NOT NULL UNIQUE,
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `default_address` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_ref` VARCHAR(32) NOT NULL UNIQUE,
  `customer_id` INT UNSIGNED NULL,
  `customer_name` VARCHAR(160) NOT NULL,
  `customer_phone` VARCHAR(32) NOT NULL,
  `customer_email` VARCHAR(190) NOT NULL DEFAULT '',
  `delivery_address` TEXT NOT NULL,
  `delivery_notes` TEXT NOT NULL,
  `order_type` ENUM('delivery', 'pickup') NOT NULL DEFAULT 'delivery',
  `payment_method` ENUM('pay_on_delivery', 'pay_on_pickup') NOT NULL DEFAULT 'pay_on_delivery',
  `status` ENUM('Pending', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
  `scheduled_for` VARCHAR(80) NULL,
  `subtotal` DECIMAL(10, 2) NOT NULL,
  `delivery_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(10, 2) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_orders_ref_phone` (`order_ref`, `customer_phone`),
  INDEX `idx_orders_status` (`status`),
  CONSTRAINT `fk_orders_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT UNSIGNED NOT NULL,
  `meal_id` INT UNSIGNED NULL,
  `meal_name` VARCHAR(160) NOT NULL,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  `quantity` INT NOT NULL,
  `line_total` DECIMAL(10, 2) NOT NULL,
  INDEX `idx_order_items_order` (`order_id`),
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_order_items_meal` FOREIGN KEY (`meal_id`) REFERENCES `meals`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `restaurant_settings` (
  `id` TINYINT UNSIGNED PRIMARY KEY,
  `restaurant_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `whatsapp_number` VARCHAR(32) NOT NULL,
  `address` TEXT NOT NULL,
  `delivery_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `delivery_fee` DECIMAL(10, 2) NOT NULL DEFAULT 1200.00,
  `minimum_order` DECIMAL(10, 2) NOT NULL DEFAULT 2500.00,
  `manual_status` ENUM('auto', 'open', 'paused') NOT NULL DEFAULT 'auto',
  `allow_scheduled_orders` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `opening_hours` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `day_of_week` TINYINT UNSIGNED NOT NULL UNIQUE,
  `day_name` VARCHAR(20) NOT NULL,
  `is_open` TINYINT(1) NOT NULL DEFAULT 1,
  `open_time` CHAR(5) NOT NULL,
  `close_time` CHAR(5) NOT NULL
) ENGINE=InnoDB;

-- Seed Demo Categories & Settings
INSERT IGNORE INTO `restaurant_settings` (`id`, `restaurant_name`, `phone`, `whatsapp_number`, `address`, `delivery_enabled`, `delivery_fee`, `minimum_order`, `manual_status`, `allow_scheduled_orders`)
VALUES (1, 'Oga\'s Kitchen', '08131909809', '2348131909809', '226 MCC Road, beside Dafeu Pharmacy, Calabar, Cross River State, Nigeria.', 1, 1200.00, 2500.00, 'auto', 1);

INSERT IGNORE INTO `opening_hours` (`day_of_week`, `day_name`, `is_open`, `open_time`, `close_time`) VALUES
(0, 'Sunday', 1, '15:00', '01:00'),
(1, 'Monday', 1, '16:00', '01:00'),
(2, 'Tuesday', 1, '16:00', '01:00'),
(3, 'Wednesday', 1, '16:00', '01:00'),
(4, 'Thursday', 1, '16:00', '01:00'),
(5, 'Friday', 1, '15:00', '02:00'),
(6, 'Saturday', 1, '15:00', '02:00');

INSERT IGNORE INTO `categories` (`name`, `slug`, `description`, `sort_order`) VALUES
('Rice & Specials', 'rice-specials', 'Smoky party jollof, festive fried rice, and signature rice bowls.', 1),
('Swallow & Soups', 'swallow-soups', 'Authentic Cross River soups paired with smooth hand-pounded swallows.', 2),
('Proteins', 'proteins', 'Char-grilled chicken, crispy croaker, peppered beef, and sweet dodo.', 3),
('Snacks', 'snacks', 'Warm baked pastries and golden evening street bites.', 4),
('Drinks', 'drinks', 'Chilled spiced hibiscus zobo and creamy northern tiger nut blends.', 5),
('Combos', 'combos', 'Generous night feast platters designed for sharing or serious cravings.', 6);
