<?php

require_once __DIR__ . '/../dao/OrderDao.php';

class OrderService extends BaseService
{
    private $statuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

    public function __construct()
    {
        $this->dao = new OrderDao();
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
        $order = $this->dao->get_by_id($id);
        if ($order === null) {
            return null;
        }
        $this->assert_access($order, $user);
        return $order;
    }

    public function create($data, $user = null)
    {
        return $this->dao->add($this->build_entity($data, $user));
    }

    public function update($id, $data, $user = null)
    {
        $existing = $this->dao->get_by_id($id);
        if ($existing === null) {
            return null;
        }
        $this->assert_access($existing, $user);
        $this->dao->update($this->build_entity($data, $user, $existing), $id);
        return $this->dao->get_by_id($id);
    }

    public function delete($id, $user = null)
    {
        $existing = $this->dao->get_by_id($id);
        if ($existing === null) {
            return false;
        }
        $this->assert_access($existing, $user);
        return $this->dao->delete($id) > 0;
    }

    public function assert_access($order, $user)
    {
        if ($user && $user['role'] !== 'admin' && (int) $order['user_id'] !== (int) $user['id']) {
            throw new RuntimeException('Forbidden.', 403);
        }
    }

    private function build_entity($data, $user = null, $existing = null)
    {
        $this->reject_unknown_fields($data, ['user_id', 'status', 'total']);
        $this->require_fields($data, ['status', 'total']);

        $user_id = $existing ? (int) $existing['user_id'] : (int) ($user['id'] ?? 0);
        if ($user && $user['role'] === 'admin' && $this->has($data, 'user_id')) {
            $user_id = $this->integer_value($data, 'user_id', 1);
        } elseif (!$user && $this->has($data, 'user_id')) {
            $user_id = $this->integer_value($data, 'user_id', 1);
        }

        $this->require_exists(new UserDao(), $user_id, 'User');

        return [
            'user_id' => $user_id,
            'status' => $this->enum_value($data, 'status', $this->statuses),
            'total' => $this->number_value($data, 'total', 0),
        ];
    }
}
