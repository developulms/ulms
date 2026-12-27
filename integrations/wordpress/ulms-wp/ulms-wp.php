<?php
/**
 * Plugin Name: ULMS University Gateway
 * Plugin URI: https://github.com/developulms/ulms
 * Description: Adds standalone university publishing features and connects WordPress institutional websites to the ULMS University Ecosystem.
 * Version: 0.1.0
 * Requires at least: 6.2
 * Requires PHP: 8.0
 * Author: ULMS
 * Author URI: https://github.com/developulms/ulms
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: ulms-university-gateway
 * Domain Path: /languages
 */

if (!defined('ABSPATH')) {
    exit;
}

define('ULMS_WP_VERSION', '0.1.0');
define('ULMS_WP_FILE', __FILE__);
define('ULMS_WP_DIR', plugin_dir_path(__FILE__));

require_once ULMS_WP_DIR . 'includes/class-ulms-wp-api-client.php';
require_once ULMS_WP_DIR . 'includes/class-ulms-wp-oidc-client.php';
require_once ULMS_WP_DIR . 'includes/class-ulms-wp-plugin.php';
require_once ULMS_WP_DIR . 'includes/class-ulms-wp-standalone.php';
require_once ULMS_WP_DIR . 'includes/class-ulms-wp-public-announcements.php';

add_action('plugins_loaded', static function (): void {
    (new ULMS_WP_Plugin())->register();
    (new ULMS_WP_Standalone())->register();
    (new ULMS_WP_Public_Announcements())->register();
});
