<?php

if (!defined('ABSPATH')) {
    exit;
}

final class ULMS_WP_Plugin
{
    private const OPTION = 'ulms_wp_settings';

    public function register(): void
    {
        add_action('admin_menu', [$this, 'register_admin_page']);
        add_action('admin_init', [$this, 'register_settings']);
        add_action('admin_post_ulms_wp_check_connection', [$this, 'handle_connection_check']);
        add_shortcode('ulms_university', [$this, 'render_university_shortcode']);
    }

    public function register_admin_page(): void
    {
        add_options_page(
            __('ULMS University Gateway', 'ulms-university-gateway'),
            __('ULMS University Gateway', 'ulms-university-gateway'),
            'manage_options',
            'ulms-university-gateway',
            [$this, 'render_settings_page']
        );
    }

    public function register_settings(): void
    {
        register_setting('ulms_wp_settings_group', self::OPTION, [
            'type' => 'array',
            'sanitize_callback' => [$this, 'sanitize_settings'],
            'default' => ['api_base_url' => '', 'institution_name' => ''],
        ]);
    }

    /**
     * @param mixed $input
     * @return array{api_base_url: string, institution_name: string}
     */
    public function sanitize_settings($input): array
    {
        $input = is_array($input) ? $input : [];
        $client = new ULMS_WP_API_Client();
        $raw_url = isset($input['api_base_url']) && is_string($input['api_base_url']) ? $input['api_base_url'] : '';
        $normalized = $client->normalize_base_url($raw_url);

        return [
            'api_base_url' => $normalized !== false ? $normalized : '',
            'institution_name' => isset($input['institution_name']) && is_string($input['institution_name'])
                ? sanitize_text_field($input['institution_name'])
                : '',
        ];
    }

    public function handle_connection_check(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die(esc_html__('You are not allowed to perform this action.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_check_connection');

        $settings = get_option(self::OPTION, []);
        $url = is_array($settings) && isset($settings['api_base_url']) ? (string) $settings['api_base_url'] : '';
        $result = (new ULMS_WP_API_Client())->check_liveness($url);
        set_transient('ulms_wp_connection_result', $result, 60);

        wp_safe_redirect(add_query_arg(
            ['page' => 'ulms-university-gateway', 'ulms_wp_checked' => '1'],
            admin_url('options-general.php')
        ));
        exit;
    }

    public function render_settings_page(): void
    {
        if (!current_user_can('manage_options')) {
            return;
        }

        $settings = get_option(self::OPTION, []);
        $settings = is_array($settings) ? $settings : [];
        $result = get_transient('ulms_wp_connection_result');
        delete_transient('ulms_wp_connection_result');
        ?>
        <div class="wrap">
            <h1><?php echo esc_html__('ULMS University Gateway', 'ulms-university-gateway'); ?></h1>
            <p><?php echo esc_html__('Connect this WordPress site to an authorized ULMS API. The initial release performs an unauthenticated liveness check only.', 'ulms-university-gateway'); ?></p>
            <form method="post" action="options.php">
                <?php settings_fields('ulms_wp_settings_group'); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="ulms-wp-api-url"><?php echo esc_html__('ULMS API base URL', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-api-url" class="regular-text" type="url" name="<?php echo esc_attr(self::OPTION); ?>[api_base_url]" value="<?php echo esc_attr((string) ($settings['api_base_url'] ?? '')); ?>" placeholder="https://api.example.edu" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-institution-name"><?php echo esc_html__('Public institution name', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-institution-name" class="regular-text" type="text" name="<?php echo esc_attr(self::OPTION); ?>[institution_name]" value="<?php echo esc_attr((string) ($settings['institution_name'] ?? '')); ?>" /></td>
                    </tr>
                </table>
                <?php submit_button(); ?>
            </form>
            <hr />
            <h2><?php echo esc_html__('Connection check', 'ulms-university-gateway'); ?></h2>
            <p><?php echo esc_html__('The check calls only /api/health/live. A successful liveness response does not prove database readiness, authentication, tenant access or end-to-end functionality.', 'ulms-university-gateway'); ?></p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="ulms_wp_check_connection" />
                <?php wp_nonce_field('ulms_wp_check_connection'); ?>
                <?php submit_button(__('Check ULMS connection', 'ulms-university-gateway'), 'secondary', 'submit', false); ?>
            </form>
            <?php if (is_array($result)) : ?>
                <div class="notice <?php echo !empty($result['ok']) ? 'notice-success' : 'notice-warning'; ?> is-dismissible"><p><?php echo esc_html((string) ($result['message'] ?? '')); ?></p></div>
            <?php endif; ?>
            <p><?php echo esc_html__('Shortcode: [ulms_university] — displays the public institution name configured above. It does not synchronize data from ULMS.', 'ulms-university-gateway'); ?></p>
        </div>
        <?php
    }

    public function render_university_shortcode(): string
    {
        $settings = get_option(self::OPTION, []);
        if (!is_array($settings) || empty($settings['institution_name'])) {
            return '';
        }

        return '<div class="ulms-wp-university">' . esc_html((string) $settings['institution_name']) . '</div>';
    }
}
