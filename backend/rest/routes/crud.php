<?php

$user_service = new UserService();
$order_service = new OrderService();
$order_item_service = new OrderItemService();

Flight::group('/api/v1', function () use ($user_service, $order_service, $order_item_service) {
    register_crud_routes('/categories', new CategoryService(), [
        'read_roles' => ['admin', 'customer'],
        'write_roles' => ['admin']
    ]);

    register_crud_routes('/products', new ProductService(), [
        'read_roles' => ['admin', 'customer'],
        'write_roles' => ['admin']
    ]);

    register_crud_routes('/users', $user_service, [
        'sanitize' => [$user_service, 'public_user'],
        'read_roles' => ['admin'],
        'write_roles' => ['admin']
    ]);

    Flight::route('GET /orders', function () use ($order_service) {
        api_run(function () use ($order_service) {
            $user = AuthMiddleware::user();
            return $order_service->get_all($user);
        });
    });
    Flight::route('GET /orders/@id:[0-9]+', function ($id) use ($order_service) {
        api_run(function () use ($order_service, $id) {
            return $order_service->get_by_id((int) $id, AuthMiddleware::user());
        });
    });
    Flight::post('/orders', function () use ($order_service) {
        api_run(function () use ($order_service) {
            return $order_service->create(request_json(), AuthMiddleware::user());
        }, 201);
    });
    Flight::put('/orders/@id:[0-9]+', function ($id) use ($order_service) {
        api_run(function () use ($order_service, $id) {
            $user = AuthMiddleware::require_role(['admin']);
            return $order_service->update((int) $id, request_json(), $user);
        });
    });
    Flight::delete('/orders/@id:[0-9]+', function ($id) use ($order_service) {
        api_run(function () use ($order_service, $id) {
            $user = AuthMiddleware::require_role(['admin']);
            return $order_service->delete((int) $id, $user) ? ['deleted' => true] : null;
        });
    });

    Flight::route('GET /order-items', function () use ($order_item_service) {
        api_run(function () use ($order_item_service) {
            $user = AuthMiddleware::user();
            return $order_item_service->get_all($user);
        });
    });
    Flight::route('GET /order-items/@id:[0-9]+', function ($id) use ($order_item_service) {
        api_run(function () use ($order_item_service, $id) {
            return $order_item_service->get_by_id((int) $id, AuthMiddleware::user());
        });
    });
    Flight::post('/order-items', function () use ($order_item_service) {
        api_run(function () use ($order_item_service) {
            return $order_item_service->create(request_json(), AuthMiddleware::user());
        }, 201);
    });
    Flight::put('/order-items/@id:[0-9]+', function ($id) use ($order_item_service) {
        api_run(function () use ($order_item_service, $id) {
            $user = AuthMiddleware::require_role(['admin']);
            return $order_item_service->update((int) $id, request_json(), $user);
        });
    });
    Flight::delete('/order-items/@id:[0-9]+', function ($id) use ($order_item_service) {
        api_run(function () use ($order_item_service, $id) {
            $user = AuthMiddleware::require_role(['admin']);
            return $order_item_service->delete((int) $id, $user) ? ['deleted' => true] : null;
        });
    });
});
