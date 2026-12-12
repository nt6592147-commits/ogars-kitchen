<?php
declare(strict_types=1);

/**
 * Copy this file to config/database.php on your cPanel server
 * and fill in your real MySQL database credentials.
 */
return [
    'db_host' => getenv('DB_HOST') ?: 'localhost',
    'db_name' => getenv('DB_NAME') ?: 'ogas_kitchen',
    'db_user' => getenv('DB_USER') ?: 'YOUR_CPANEL_DB_USER',
    'db_pass' => getenv('DB_PASS') ?: 'YOUR_CPANEL_DB_PASSWORD',
    'db_charset' => 'utf8mb4',
];
