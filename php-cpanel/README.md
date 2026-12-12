# Oga's Kitchen — cPanel PHP 8+ & MySQL Deployment Package

This directory contains the cPanel-ready PHP 8+ / PDO / MySQL (`ogas_kitchen`) schema, configuration template, and REST API endpoints requested for standard Apache/PHP hosting.

## Quick Setup on cPanel
1. Create a MySQL database named `ogas_kitchen` in **MySQL Databases** and import `database/schema.sql` via **phpMyAdmin**.
2. Copy `config/config.example.php` to `config/database.php` and enter your cPanel database username and password.
3. Build the frontend assets (`npm run build` from project root) and copy `dist/` alongside `api/`, `includes/`, and `config/` into `public_html/`.
4. Create an initial admin record using PHP `password_hash($password, PASSWORD_DEFAULT)`.

> **Note:** In the AI Studio cloud preview environment (which runs Node.js on port 3000 without a PHP/MySQL daemon), the live interactive demonstration runs against the Express + SQLite backend in `server.ts` so every customer and admin feature works end-to-end immediately.
