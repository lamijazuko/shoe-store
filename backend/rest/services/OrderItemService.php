<?php

class OrderItemService extends BaseService
{
    public function __construct()
    {
        $this->dao = new OrderItemDao();
    }

    public function get_all($user = null)
    {
        if ($user && $user['role'] !== 'admin') {
            return $this->dao->get_by_user_id((int) $user['id']);
        }
        return $this->dao->get_all();
    }

    public function get_by_id($id, $user = null)
    {
        $item = $this->dao->get_by_id($id);
        if ($item === null) {
            return null;
        }
        $this->assert_access($item['order_id'], $user);
        return $item;
    }

    public function create($data, $user = null)
    {
        $entity = $this->build_entity($data, $user);
        $this->assert_access($entity['order_id'], $user);
        return $this->dao->add($entity);
    }

    public function update($id, $data, $user = null)
    {
        $existing = $this->dao->get_by_id($id);
        if ($existing === null) {
            return null;
        }
        $this->assert_access($existing['order_id'], $user);
        $entity = $this->build_entity($data, $user, $existing);
        $this->assert_access($entity['order_id'], $user);
        $this->dao->update($entity, $id);
        return $this->dao->get_by_id($id);
    }

    public function delete($id, $user = null)
    {
        $existing = $this->dao->get_by_id($id);
        if ($existing === null) {
            return false;
        }
        $this->assert_access($existing['order_id'], $user);
        return $this->dao->delete($id) > 0;
    }

    private function assert_access($order_id, $user)
    {
        if (!$user || $user['role'] === 'admin') {
            return;
        }
        $order = (new OrderDao())->get_by_id($order_id);
        if ($order === null || (int) $order['user_id'] !== (int) $user['id']) {
            throw new RuntimeException('Forbidden.', 403);
        }
    }

    private function build_entity($data, $user = null, $existing = null)
    {
        $this->reject_unknown_fields($data, ['order_id', 'product_id', 'size', 'quantity', 'unit_price']);
        $this->require_fields($data, ['order_id', 'product_id', 'size', 'quantity', 'unit_price']);

        $order_id = $this->integer_value($data, 'order_id', 1);
        $product_id = $this->integer_value($data, 'product_id', 1);

        $this->require_exists(new OrderDao(), $order_id, 'Order');
        $this->require_exists(new ProductDao(), $product_id, 'Product');

        return [
            'order_id' => $order_id,
            'product_id' => $product_id,
            'size' => $this->string_value($data, 'size', 10),
            'quantity' => $this->integer_value($data, 'quantity', 1),
            'unit_price' => $this->number_value($data, 'unit_price', 0),
        ];
    }
}
