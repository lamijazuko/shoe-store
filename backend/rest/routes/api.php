<?php

require_once __DIR__ . '/exchange-rates.php';
require_once __DIR__ . '/crud.php';
require_once __DIR__ . '/auth.php';

Flight::route('GET /api/v1/health', function () {
    api_run(function () {
        return [
            'app' => 'ShoeStore API',
            'status' => 'ok',
        ];
    });
});
