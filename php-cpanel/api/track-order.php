<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
header('Content-Type: application/json');

$ref = strtoupper(trim($_GET['ref'] ?? ''));
$phone = preg_replace('/\D+/', '', trim($_GET['phone'] ?? ''));

if ($ref === '' || strlen($phone) < 7) {
    http_response_code(400);
    echo json_encode(['error' => 'Order reference and phone number are required.']);
    exit;
}

$pdo = get_pdo();
$stmt = $pdo->prepare('SELECT * FROM orders WHERE UPPER(order_ref) = ? LIMIT 1');
$stmt->execute([$ref]);
$order = $stmt->fetch();

if (!$order) {
    http_response_code(404);
    echo json_encode(['error' => 'Order not found.']);
    exit;
}

$storedPhone = preg_replace('/\D+/', '', $order['customer_phone']);
if ($storedPhone !== $phone && substr($storedPhone, -10) !== substr($phone, -10)) {
    http_response_code(404);
    echo json_encode(['error' => 'Order not found.']);
    exit;
}

$itemStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
$itemStmt->execute([(int) $order['id']]);
$order['items'] = $itemStmt->fetchAll();

echo json_encode(['order' => $order]);
