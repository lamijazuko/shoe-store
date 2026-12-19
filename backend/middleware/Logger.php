<?php

class Logger
{
    public static function info($message, $context = [])
    {
        self::write('info.log', 'INFO', $message, $context);
    }

    public static function error($message, $context = [])
    {
        self::write('error.log', 'ERROR', $message, $context);
    }

    private static function write($file, $level, $message, $context)
    {
        $dir = Config::LOG_DIR();
        if (!is_dir($dir)) {
            mkdir($dir, 0777, true);
        }

        $line = '[' . date('Y-m-d H:i:s') . '] [' . $level . '] ' . $message;
        if (!empty($context)) {
            $line .= ' ' . json_encode($context);
        }
        $line .= PHP_EOL;

        file_put_contents($dir . DIRECTORY_SEPARATOR . $file, $line, FILE_APPEND);
    }
}
