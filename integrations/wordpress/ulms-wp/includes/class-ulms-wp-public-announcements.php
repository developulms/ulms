<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Public ULMS announcements adapter.
 *
 * A trusted integration credential must be supplied by a server-side provider
 * (for example a secret-manager-backed MU plugin). It is never stored by this
 * plugin or exposed to page markup, block attributes or browser JavaScript.
 */
final class ULMS_WP_Public_Announcements
{
    private const CACHE_TTL = 60;

    public function register(): void
    {
        add_shortcode('ulms_public_announcements', [$this, 'render']);
    }

    /**
     * Render only the tenant-wide public feed from ULMS.
     *
     * Credential provider filter contract:
     * apply_filters('ulms_wp_public_api_credentials', null, $base_url)
     * returns ['access_token' => string, 'tenant_id' => string].
     */
    public function render($attributes = []): string
    {
        $attributes = shortcode_atts(['limit' => 10], is_array($attributes) ? $attributes : [], 'ulms_public_announcements');
        $limit = filter_var($attributes['limit'], FILTER_VALIDATE_INT);
        if ($limit === false || $limit < 1 || $limit > 50) {
            return '';
        }

        $settings = get_option('ulms_wp_settings', []);
        $base_url = is_array($settings) ? (string) ($settings['api_base_url'] ?? '') : '';
        $client = new ULMS_WP_API_Client();
        $normalized = $client->normalize_base_url($base_url);
        if ($normalized === false) {
            return '';
        }

        $credentials = apply_filters('ulms_wp_public_api_credentials', null, $normalized);
        if (!is_array($credentials) ||
            !is_string($credentials['access_token'] ?? null) ||
            $credentials['access_token'] === '' ||
            !is_string($credentials['tenant_id'] ?? null) ||
            !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $credentials['tenant_id'])) {
            return '';
        }

        $cache_key = 'ulms_wp_public_ann_' . substr(hash('sha256', $normalized . '|' . $credentials['tenant_id'] . '|' . $limit), 0, 32);
        $data = get_transient($cache_key);
        if (!is_array($data)) {
            $response = $client->get_v1(
                $normalized,
                '/communications/announcements',
                $credentials['access_token'],
                $credentials['tenant_id'],
                ['limit' => $limit, 'offset' => 0]
            );
            if (empty($response['ok']) || !is_array($response['data']['items'] ?? null)) {
                return '';
            }
            $data = $response['data']['items'];
            set_transient($cache_key, $data, self::CACHE_TTL);
        }

        if ($data === []) {
            return '';
        }

        $output = '<section class="ulms-public-announcements" aria-label="' . esc_attr__('University announcements', 'ulms-university-gateway') . '">';
        foreach (array_slice($data, 0, $limit) as $item) {
            if (!is_array($item) ||
                !is_string($item['title'] ?? null) ||
                !is_string($item['body'] ?? null)) {
                continue;
            }
            $output .= '<article class="ulms-public-announcement">';
            $output .= '<h3>' . esc_html($item['title']) . '</h3>';
            $output .= '<div class="ulms-public-announcement__body">' . nl2br(esc_html($item['body'])) . '</div>';
            if (is_string($item['publishedAt'] ?? null) && $item['publishedAt'] !== '') {
                $timestamp = strtotime($item['publishedAt']);
                if ($timestamp !== false) {
                    $output .= '<time datetime="' . esc_attr(gmdate('c', $timestamp)) . '">' . esc_html(wp_date(get_option('date_format'), $timestamp)) . '</time>';
                }
            }
            $output .= '</article>';
        }
        $output .= '</section>';
        return $output;
    }
}
