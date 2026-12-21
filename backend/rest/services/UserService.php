<?php

class UserService extends BaseService
{
    private $roles = ['customer', 'admin'];

    public function __construct()
    {
        $this->dao = new UserDao();
    }

    public function get_all()
    {
        return array_map([$this, 'public_user'], $this->dao->get_all());
    }

    public function get_by_id($id)
    {
        return $this->public_user($this->dao->get_by_id($id));
    }

    public function public_user($user)
    {
        if ($user === null) {
            return null;
        }

        unset($user['password_hash']);
        return $user;
    }

    public function register($data)
    {
        $entity = $this->build_register_entity($data);
        $this->assert_email_available($entity['email']);
        $user = $this->dao->add($entity);
        return $this->issue_token($user);
    }

    public function login($data)
    {
        $this->reject_unknown_fields($data, ['email', 'password']);
        $this->require_fields($data, ['email', 'password']);

        $email = $this->email_value($data, 'email');
        $password = $this->string_value($data, 'password', 255);
        $user = $this->dao->get_by_email($email);

        if ($user === null || !password_verify($password, $user['password_hash'])) {
            throw new RuntimeException('Invalid email or password.', 401);
        }

        return $this->issue_token($user);
    }

    public function issue_token($user)
    {
        $user = $this->public_user($user);
        $payload = [
            'id' => (int) $user['id'],
            'email' => $user['email'],
            'role' => $user['role'],
            'iat' => time(),
            'exp' => time() + ((int) Config::JWT_EXPIRES_MINUTES() * 60)
        ];

        return [
            'token' => Jwt::encode($payload, Config::JWT_SECRET()),
            'user' => $user
        ];
    }

    public function create($data)
    {
        $entity = $this->build_entity($data);
        $this->assert_email_available($entity['email']);
        return $this->public_user($this->dao->add($entity));
    }

    public function update($id, $data)
    {
        if ($this->dao->get_by_id($id) === null) {
            return null;
        }

        $entity = $this->build_entity($data, $id);
        $this->assert_email_available($entity['email'], $id);

        $this->dao->update($entity, $id);
        return $this->public_user($this->dao->get_by_id($id));
    }

    public function delete($id)
    {
        if ($this->dao->get_by_id($id) === null) {
            return false;
        }

        return $this->dao->delete($id) > 0;
    }

    private function build_register_entity($data)
    {
        $this->reject_unknown_fields($data, ['first_name', 'last_name', 'email', 'password', 'phone']);
        $this->require_fields($data, ['first_name', 'last_name', 'email', 'password']);

        $entity = [
            'first_name' => $this->string_value($data, 'first_name', 100),
            'last_name' => $this->string_value($data, 'last_name', 100),
            'email' => $this->email_value($data, 'email'),
            'password_hash' => password_hash($this->string_value($data, 'password', 255), PASSWORD_DEFAULT),
            'role' => 'customer'
        ];

        if ($this->has($data, 'phone') && $data['phone'] !== null && $data['phone'] !== '') {
            $entity['phone'] = $this->string_value($data, 'phone', 50, false);
        }

        return $entity;
    }

    private function build_entity($data, $id = null)
    {
        $this->reject_unknown_fields($data, ['first_name', 'last_name', 'email', 'password', 'password_hash', 'phone', 'role']);
        $this->require_fields($data, ['first_name', 'last_name', 'email', 'role']);
        if ($id === null && !$this->has($data, 'password') && !$this->has($data, 'password_hash')) {
            throw new InvalidArgumentException('password is required.');
        }

        $entity = [
            'first_name' => $this->string_value($data, 'first_name', 100),
            'last_name' => $this->string_value($data, 'last_name', 100),
            'email' => $this->email_value($data, 'email'),
            'role' => $this->enum_value($data, 'role', $this->roles),
        ];

        if ($this->has($data, 'password') && $data['password'] !== '') {
            $entity['password_hash'] = password_hash($this->string_value($data, 'password', 255), PASSWORD_DEFAULT);
        } elseif ($this->has($data, 'password_hash') && $data['password_hash'] !== '') {
            $entity['password_hash'] = $this->string_value($data, 'password_hash', 255);
        } elseif ($id !== null) {
            $existing = $this->dao->get_by_id($id);
            $entity['password_hash'] = $existing['password_hash'];
        }

        if ($this->has($data, 'phone') && $data['phone'] !== null && $data['phone'] !== '') {
            $entity['phone'] = $this->string_value($data, 'phone', 50, false);
        } else {
            $entity['phone'] = null;
        }

        return $entity;
    }

    private function assert_email_available($email, $exclude_id = null)
    {
        $existing = $this->dao->get_by_email($email);
        if ($existing === null) {
            return;
        }

        if ($exclude_id !== null && (int) $existing['id'] === (int) $exclude_id) {
            return;
        }

        throw new InvalidArgumentException('Email already exists.');
    }
}
