<?php

function api_error_payload($status, $message)
{
    return [
        'error' => [
            'status' => $status,
            'message' => $message,
        ],
    ];
}

function api_halt($status, $message)
{
    Flight::jsonHalt(api_error_payload($status, $message), $status);
}

function api_error($status, $message)
{
    Flight::json(api_error_payload($status, $message), $status);
}

function request_json()
{
    $body = Flight::request()->getBody();
    if (trim($body) === '') {
        return [];
    }

    $data = json_decode($body, true);
    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
        throw new InvalidArgumentException('Request body must be a JSON object.');
    }

    return $data;
}

function register_crud_routes($path, $service, $options = [])
{
    $sanitizer = $options['sanitize'] ?? null;
    $read_roles = $options['read_roles'] ?? null;
    $write_roles = $options['write_roles'] ?? null;

    $format = function ($entity) use ($sanitizer) {
        return $sanitizer === null ? $entity : $sanitizer($entity);
    };

    Flight::route('GET ' . $path, function () use ($service, $format, $read_roles) {
        api_run(function () use ($service, $format, $read_roles) {
            if ($read_roles !== null) {
                AuthMiddleware::require_role($read_roles);
            }
            return array_map($format, $service->get_all());
        });
    });

    Flight::route('GET ' . $path . '/@id:[0-9]+', function ($id) use ($service, $format, $read_roles) {
        api_run(function () use ($service, $format, $read_roles, $id) {
            if ($read_roles !== null) {
                AuthMiddleware::require_role($read_roles);
            }
            return $format($service->get_by_id((int) $id));
        });
    });

    Flight::post($path, function () use ($service, $format, $write_roles) {
        api_run(function () use ($service, $format, $write_roles) {
            if ($write_roles !== null) {
                AuthMiddleware::require_role($write_roles);
            }
            return $format($service->create(request_json()));
        }, 201);
    });

    Flight::put($path . '/@id:[0-9]+', function ($id) use ($service, $format, $write_roles) {
        api_run(function () use ($service, $format, $write_roles, $id) {
            if ($write_roles !== null) {
                AuthMiddleware::require_role($write_roles);
            }
            return $format($service->update((int) $id, request_json()));
        });
    });

    Flight::delete($path . '/@id:[0-9]+', function ($id) use ($service, $write_roles) {
        api_run(function () use ($service, $write_roles, $id) {
            if ($write_roles !== null) {
                AuthMiddleware::require_role($write_roles);
            }
            return $service->delete((int) $id) ? ['deleted' => true] : null;
        });
    });
}

function api_run($callback, $status = 200)
{
    try {
        $result = $callback();
        if ($result === null) {
            api_halt(404, 'Resource not found.');
        }
        Flight::json(['data' => $result], $status);
    } catch (InvalidArgumentException $error) {
        api_error(400, $error->getMessage());
    } catch (RuntimeException $error) {
        $status = in_array($error->getCode(), [401, 403], true) ? (int) $error->getCode() : 500;
        if ($status === 500) {
            Logger::error('Request failed', ['message' => $error->getMessage()]);
        }
        api_error($status, $error->getMessage());
    } catch (Throwable $error) {
        Logger::error('Request failed', ['message' => $error->getMessage(), 'file' => $error->getFile(), 'line' => $error->getLine()]);
        api_error(500, 'Internal server error.');
    }
}
