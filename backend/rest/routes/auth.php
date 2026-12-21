<?php

$user_service = new UserService();

Flight::group('/api/v1/auth', function () use ($user_service) {
    Flight::post('/register', function () use ($user_service) {
        api_run(function () use ($user_service) {
            return $user_service->register(request_json());
        }, 201);
    });

    Flight::post('/login', function () use ($user_service) {
        api_run(function () use ($user_service) {
            return $user_service->login(request_json());
        });
    });

    Flight::route('GET /me', function () use ($user_service) {
        api_run(function () use ($user_service) {
            $user = AuthMiddleware::user();
            return $user_service->public_user($user);
        });
    });

    Flight::put('/me', function () use ($user_service) {
        api_run(function () use ($user_service) {
            $user = AuthMiddleware::user();
            $data = request_json();
            $data['role'] = $user['role'];
            return $user_service->update((int) $user['id'], $data);
        });
    });
});
