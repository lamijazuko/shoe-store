<?php

require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/config/config.php';
require_once __DIR__ . '/middleware/Logger.php';
require_once __DIR__ . '/middleware/Jwt.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/rest/routes/_helpers.php';

Flight::before('start', function () {
    $request = Flight::request();
    Flight::set('request_start', microtime(true));
    Logger::info('Request received', [
        'method' => $request->method,
        'url' => $request->url,
        'ip' => $_SERVER['REMOTE_ADDR'] ?? 'unknown'
    ]);
});

Flight::after('start', function () {
    $start = Flight::get('request_start');
    $duration_ms = $start ? round((microtime(true) - $start) * 1000, 2) : null;
    Logger::info('Request completed', [
        'method' => Flight::request()->method,
        'url' => Flight::request()->url,
        'status' => http_response_code(),
        'duration_ms' => $duration_ms
    ]);
});

Flight::map('notFound', function () {
    Logger::error('Endpoint not found', ['url' => Flight::request()->url, 'method' => Flight::request()->method]);
    api_halt(404, 'Endpoint not found.');
});

Flight::map('error', function ($error) {
    Logger::error('Unhandled error', [
        'message' => $error->getMessage(),
        'file' => $error->getFile(),
        'line' => $error->getLine()
    ]);
    api_halt(500, 'Internal server error.');
});

require_once __DIR__ . '/rest/routes/api.php';

Flight::start();
