<?php

class Config
{
    public static function DB_HOST()
    {
        return 'localhost';
    }

    public static function DB_PORT()
    {
        return 3306;
    }

    public static function DB_NAME()
    {
        return 'shoestore';
    }

    public static function DB_USER()
    {
        return 'root';
    }

    public static function DB_PASSWORD()
    {
        return '';
    }

    public static function JWT_SECRET()
    {
        return 'CHANGE_ME_TO_A_LONG_RANDOM_SECRET';
    }

    public static function JWT_EXPIRES_MINUTES()
    {
        return 120;
    }

    public static function LOG_DIR()
    {
        return __DIR__ . '/../logs';
    }

    public static function exchange_rate_api_key()
    {
        return 'YOUR_EXCHANGE_RATE_API_KEY';
    }

    public static function exchange_rate_api_url()
    {
        return 'https://v6.exchangerate-api.com/v6';
    }

    public static function exchange_rate_timeout_seconds()
    {
        return 5;
    }

    public static function exchange_rate_connect_timeout_seconds()
    {
        return 3;
    }
}
