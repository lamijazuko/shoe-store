<?php

class AuthMiddleware
{
    public static function user()
    {
        $user = Flight::get('user');
        if ($user) {
            return $user;
        }

        $token = self::token_from_request();
        if ($token === null) {
            throw new RuntimeException('Authentication required.', 401);
        }

        try {
            $payload = Jwt::decode($token, Config::JWT_SECRET());
        } catch (RuntimeException $e) {
            throw new RuntimeException('Invalid or expired token.', 401);
        }

        $user = (new UserDao())->get_by_id((int) ($payload['id'] ?? 0));
        if ($user === null) {
            throw new RuntimeException('Invalid or expired token.', 401);
        }

        unset($user['password_hash']);
        Flight::set('user', $user);
        return $user;
    }

    public static function authenticate()
    {
        self::user();
        return true;
    }

    public static function require_role($roles)
    {
        $user = self::user();
        $roles = is_array($roles) ? $roles : [$roles];
        if (!in_array($user['role'], $roles, true)) {
            throw new RuntimeException('Forbidden.', 403);
        }
        return $user;
    }

    public static function token_from_request()
    {
        $header = '';
        if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
            $header = $_SERVER['HTTP_AUTHORIZATION'];
        } elseif (function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }

        if (preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            return trim($matches[1]);
        }
        return null;
    }
}
