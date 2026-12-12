<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
header('Content-Type: application/json');

$pdo = get_pdo();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $category = trim($_GET['category'] ?? '');
    $q = trim($_GET['q'] ?? '');

    $sql = 'SELECT m.*, c.name AS category_name, c.slug AS category_slug FROM meals m JOIN categories c ON m.category_id = c.id WHERE 1=1';
    $params = [];

    if ($category !== '' && $category !== 'all') {
        $sql .= ' AND c.slug = ?';
        $params[] = $category;
    }
    if ($q !== '') {
        $sql .= ' AND (m.name LIKE ? OR m.description LIKE ?)';
        $params[] = "%$q%";
        $params[] = "%$q%";
    }
    $sql .= ' ORDER BY m.is_featured DESC, c.sort_order ASC, m.id ASC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    echo json_encode(['meals' => $stmt->fetchAll()]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
