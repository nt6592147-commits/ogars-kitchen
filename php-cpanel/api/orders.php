<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
header('Content-Type: application/json');

$pdo = get_pdo();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input') ?: '{}', true);
    $name = trim((string) ($data['customer_name'] ?? ''));
    $phone = trim((string) ($data['customer_phone'] ?? ''));
    $email = trim((string) ($data['customer_email'] ?? ''));
    $address = trim((string) ($data['delivery_address'] ?? ''));
    $notes = trim((string) ($data['delivery_notes'] ?? ''));
    $orderType = ($data['order_type'] ?? 'delivery') === 'pickup' ? 'pickup' : 'delivery';
    $items = is_array($data['items'] ?? null) ? $data['items'] : [];

    if (strlen($name) < 2 || strlen(preg_replace('/\D+/', '', $phone)) < 7 || empty($items)) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid customer name, phone, and cart items are required.']);
        exit;
    }

    $settings = $pdo->query('SELECT * FROM restaurant_settings WHERE id = 1')->fetch();
    $mealStmt = $pdo->prepare('SELECT id, name, price, is_available FROM meals WHERE id = ?');

    $subtotal = 0.0;
    $resolved = [];
    foreach ($items as $entry) {
        $mealId = (int) ($entry['meal_id'] ?? 0);
        $qty = (int) ($entry['quantity'] ?? 0);
        if ($mealId <= 0 || $qty <= 0) continue;
        $mealStmt->execute([$mealId]);
        $meal = $mealStmt->fetch();
        if (!$meal || !$meal['is_available']) {
            http_response_code(400);
            echo json_encode(['error' => 'Selected meal is unavailable.']);
            exit;
        }
        $unit = (float) $meal['price'];
        $line = $unit * $qty;
        $subtotal += $line;
        $resolved[] = ['meal_id' => $mealId, 'meal_name' => $meal['name'], 'unit_price' => $unit, 'quantity' => $qty, 'line_total' => $line];
    }

    $deliveryFee = $orderType === 'delivery' ? (float) $settings['delivery_fee'] : 0.0;
    $total = $subtotal + $deliveryFee;
    $orderRef = sprintf('OK-%s-%04d', date('Y'), random_int(1000, 9999));

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('INSERT INTO orders (order_ref, customer_name, customer_phone, customer_email, delivery_address, delivery_notes, order_type, payment_method, status, subtotal, delivery_fee, total_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, "Pending", ?, ?, ?)');
        $stmt->execute([
            $orderRef,
            $name,
            $phone,
            $email,
            $orderType === 'pickup' ? 'Pickup at ' . $settings['address'] : $address,
            $notes,
            $orderType,
            $orderType === 'pickup' ? 'pay_on_pickup' : 'pay_on_delivery',
            $subtotal,
            $deliveryFee,
            $total,
        ]);
        $orderId = (int) $pdo->lastInsertId();

        $itemStmt = $pdo->prepare('INSERT INTO order_items (order_id, meal_id, meal_name, unit_price, quantity, line_total) VALUES (?, ?, ?, ?, ?, ?)');
        foreach ($resolved as $r) {
            $itemStmt->execute([$orderId, $r['meal_id'], $r['meal_name'], $r['unit_price'], $r['quantity'], $r['line_total']]);
        }
        $pdo->commit();
        http_response_code(201);
        echo json_encode(['order_ref' => $orderRef, 'total_amount' => $total]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['error' => 'Order creation failed.']);
    }
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
