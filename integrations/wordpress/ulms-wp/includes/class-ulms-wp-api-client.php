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
            return ['ok' => false, 'message' => __('Enter a valid HTTPS API base URL.', 'ulms-wp')];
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
            return ['ok' => false, 'message' => __('The ULMS liveness endpoint could not be reached.', 'ulms-wp')];
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status >= 200 && $status < 300) {
            return ['ok' => true, 'message' => __('The ULMS liveness endpoint responded successfully. This does not verify application readiness.', 'ulms-wp'), 'status' => $status];
        }

        return ['ok' => false, 'message' => __('The ULMS liveness endpoint returned an unsuccessful response.', 'ulms-wp'), 'status' => $status];
    }
}
