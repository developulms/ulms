<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Minimal unauthenticated liveness client.
 *
 * This deliberately does not imply readiness, authentication or tenant access.
 */
final class ULMS_WP_API_Client
{
    /**
     * Validate an API base URL and return its normalized form.
     */
    public function normalize_base_url(string $url): string|false
    {
        $url = trim($url);
        if ($url === '' || preg_match('/[\r\n]/', $url)) {
            return false;
        }

        $parts = wp_parse_url($url);
        if (!is_array($parts)
            || ($parts['scheme'] ?? '') !== 'https'
            || empty($parts['host'])
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['query'])
            || isset($parts['fragment'])
        ) {
            return false;
        }

        if (isset($parts['port']) && (int) $parts['port'] !== 443) {
            return false;
        }

        $host = strtolower((string) $parts['host']);
        if ($host === 'localhost' || str_ends_with($host, '.localhost') || filter_var($host, FILTER_VALIDATE_IP)) {
            return false;
        }

        $path = isset($parts['path']) ? untrailingslashit($parts['path']) : '';
        return 'https://' . $host . $path;
    }

    /**
     * Probe only the fixed liveness path. No credentials or redirects.
     *
     * @return array{ok: bool, message: string, status?: int}
     */
    public function check_liveness(string $base_url): array
    {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false) {
            return ['ok' => false, 'message' => __('Enter a valid HTTPS API base URL.', 'ulms-university-gateway')];
        }

        $response = wp_safe_remote_get($normalized . '/api/health/live', [
            'timeout'             => 5,
            'redirection'         => 0,
            'sslverify'           => true,
            'reject_unsafe_urls'  => true,
            'limit_response_size' => 4096,
            'headers'             => ['Accept' => 'application/json'],
        ]);

        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The ULMS liveness endpoint could not be reached.', 'ulms-university-gateway')];
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status >= 200 && $status < 300) {
            return ['ok' => true, 'message' => __('The ULMS liveness endpoint responded successfully. This does not verify application readiness.', 'ulms-university-gateway'), 'status' => $status];
        }

        return ['ok' => false, 'message' => __('The ULMS liveness endpoint returned an unsuccessful response.', 'ulms-university-gateway'), 'status' => $status];
    }
    /**
     * Perform a tenant-authorized, read-only request against the stable v1 integration API.
     * The bearer token is supplied per call and is never persisted by this client.
     *
     * @param array<string, string|int> $query
     * @return array{ok: bool, message: string, data?: mixed, status?: int}
     */
    public function get_v1(
        string $base_url,
        string $path,
        string $access_token,
        string $tenant_id,
        array $query = []
    ): array {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false
            || !in_array($path, ['/academic/courses', '/academic/calendars', '/admissions/intakes'], true)
            || $access_token === ''
            || strlen($access_token) > 8192
            || !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token)
            || !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id)
        ) {
            return ['ok' => false, 'message' => __('The ULMS API request configuration is invalid.', 'ulms-university-gateway')];
        }

        $allowed_query_keys = ['limit', 'status', 'programId'];
        foreach ($query as $key => $value) {
            if (!in_array($key, $allowed_query_keys, true)
                || (!is_string($value) && !is_int($value))
                || (is_string($value) && (strlen($value) > 128 || preg_match('/[\\r\\n]/', $value)))
            ) {
                return ['ok' => false, 'message' => __('The ULMS API query is invalid.', 'ulms-university-gateway')];
            }
        }

        $url = add_query_arg($query, $normalized . '/api/v1' . $path);
        $response = wp_safe_remote_get($url, [
            'timeout'             => 8,
            'redirection'         => 0,
            'sslverify'           => true,
            'reject_unsafe_urls'  => true,
            'limit_response_size' => 262144,
            'headers'             => [
                'Accept'        => 'application/json',
                'Authorization' => 'Bearer ' . $access_token,
                'X-Tenant-ID'   => $tenant_id,
            ],
        ]);

        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The ULMS API request could not be completed.', 'ulms-university-gateway')];
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => __('The ULMS API returned an unsuccessful response.', 'ulms-university-gateway'), 'status' => $status];
        }

        $body = wp_remote_retrieve_body($response);
        try {
            $data = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('The ULMS API returned an invalid JSON response.', 'ulms-university-gateway'), 'status' => $status];
        }

        if (!is_array($data)) {
            return ['ok' => false, 'message' => __('The ULMS API response has an unsupported format.', 'ulms-university-gateway'), 'status' => $status];
        }

        return ['ok' => true, 'message' => __('The ULMS API request succeeded.', 'ulms-university-gateway'), 'data' => $data, 'status' => $status];
    }

}
