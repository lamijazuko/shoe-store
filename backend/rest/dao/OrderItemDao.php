<?php

require_once __DIR__ . '/BaseDao.php';

class OrderItemDao extends BaseDao
{
    public function __construct()
    {
        parent::__construct('order_items', [
            'order_id',
            'product_id',
            'size',
            'quantity',
            'unit_price',
        ]);
    }

    public function get_by_user_id($user_id)
    {
        return $this->query(
            "SELECT oi.* FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.user_id = :user_id ORDER BY oi.id",
            ['user_id' => $user_id]
        );
    }
}
