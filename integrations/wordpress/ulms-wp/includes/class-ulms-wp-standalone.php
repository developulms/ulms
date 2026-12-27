<?php
/**
 * Standalone university content modules for ordinary WordPress installations.
 *
 * @package ULMS_University_Gateway
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Provides local university content without requiring a ULMS API connection.
 */
final class ULMS_WP_Standalone
{
    private const EVENT_START_META = '_ulms_wp_event_start';
    private const EVENT_END_META = '_ulms_wp_event_end';
    private const EVENT_VENUE_META = '_ulms_wp_event_venue';
    private const PROGRAM_AWARD_META = '_ulms_wp_program_award';
    private const PROGRAM_DURATION_META = '_ulms_wp_program_duration';
    private const PROGRAM_MODE_META = '_ulms_wp_program_mode';

    public function register(): void
    {
        add_action('init', [$this, 'register_content_types']);
        add_action('init', [$this, 'register_blocks']);
        add_action('add_meta_boxes', [$this, 'register_event_meta_box']);
        add_action('add_meta_boxes', [$this, 'register_program_meta_box']);
        add_action('save_post_ulms_event', [$this, 'save_event_meta'], 10, 2);
        add_action('save_post_ulms_program', [$this, 'save_program_meta'], 10, 2);
        add_shortcode('ulms_announcements', [$this, 'render_announcements']);
        add_shortcode('ulms_programs', [$this, 'render_programs']);
        add_shortcode('ulms_departments', [$this, 'render_departments']);
        add_shortcode('ulms_events', [$this, 'render_events']);
    }

    public function register_content_types(): void
    {
        $types = [
            'ulms_announcement' => [
                'singular' => __('Announcement', 'ulms-university-gateway'),
                'plural' => __('Announcements', 'ulms-university-gateway'),
                'menu' => __('Announcements', 'ulms-university-gateway'),
                'supports' => ['title', 'editor', 'excerpt', 'thumbnail', 'revisions'],
            ],
            'ulms_program' => [
                'singular' => __('Academic Programme', 'ulms-university-gateway'),
                'plural' => __('Academic Programmes', 'ulms-university-gateway'),
                'menu' => __('Programmes', 'ulms-university-gateway'),
                'supports' => ['title', 'editor', 'excerpt', 'thumbnail', 'revisions'],
            ],
            'ulms_department' => [
                'singular' => __('Department', 'ulms-university-gateway'),
                'plural' => __('Departments', 'ulms-university-gateway'),
                'menu' => __('Departments', 'ulms-university-gateway'),
                'supports' => ['title', 'editor', 'excerpt', 'thumbnail', 'revisions'],
            ],
            'ulms_event' => [
                'singular' => __('University Event', 'ulms-university-gateway'),
                'plural' => __('University Events', 'ulms-university-gateway'),
                'menu' => __('Events', 'ulms-university-gateway'),
                'supports' => ['title', 'editor', 'excerpt', 'thumbnail', 'revisions'],
            ],
        ];

        foreach ($types as $type => $labels) {
            register_post_type($type, [
                'labels' => [
                    'name' => $labels['plural'],
                    'singular_name' => $labels['singular'],
                    // translators: %s is the singular name of this university content type.
                    'add_new_item' => sprintf(__('Add %s', 'ulms-university-gateway'), $labels['singular']),
                    // translators: %s is the singular name of this university content type.
                    'edit_item' => sprintf(__('Edit %s', 'ulms-university-gateway'), $labels['singular']),
                    // translators: %s is the singular name of this university content type.
                    'view_item' => sprintf(__('View %s', 'ulms-university-gateway'), $labels['singular']),
                    // translators: %s is the plural name of this university content type.
                    'search_items' => sprintf(__('Search %s', 'ulms-university-gateway'), $labels['plural']),
                    // translators: %s is the plural name of this university content type.
                    'not_found' => sprintf(__('No %s found.', 'ulms-university-gateway'), strtolower($labels['plural'])),
                    'menu_name' => $labels['menu'],
                ],
                'public' => true,
                'show_in_rest' => true,
                'has_archive' => true,
                'rewrite' => ['slug' => str_replace('_', '-', substr($type, 5))],
                'menu_icon' => 'dashicons-welcome-learn-more',
                'supports' => $labels['supports'],
            ]);
        }

        register_taxonomy('ulms_faculty', ['ulms_department', 'ulms_program'], [
            'labels' => [
                'name' => __('Faculties', 'ulms-university-gateway'),
                'singular_name' => __('Faculty', 'ulms-university-gateway'),
                'search_items' => __('Search faculties', 'ulms-university-gateway'),
                'all_items' => __('All faculties', 'ulms-university-gateway'),
                'edit_item' => __('Edit faculty', 'ulms-university-gateway'),
                'add_new_item' => __('Add new faculty', 'ulms-university-gateway'),
            ],
            'public' => true,
            'hierarchical' => true,
            'show_in_rest' => true,
            'show_admin_column' => true,
            'rewrite' => ['slug' => 'university-faculty'],
        ]);

        register_taxonomy('ulms_program_level', ['ulms_program'], [
            'labels' => [
                'name' => __('Programme levels', 'ulms-university-gateway'),
                'singular_name' => __('Programme level', 'ulms-university-gateway'),
                'search_items' => __('Search programme levels', 'ulms-university-gateway'),
                'all_items' => __('All programme levels', 'ulms-university-gateway'),
                'edit_item' => __('Edit programme level', 'ulms-university-gateway'),
                'add_new_item' => __('Add programme level', 'ulms-university-gateway'),
            ],
            'public' => true,
            'hierarchical' => true,
            'show_in_rest' => true,
            'show_admin_column' => true,
            'rewrite' => ['slug' => 'programme-level'],
        ]);

        register_taxonomy('ulms_event_category', ['ulms_event'], [
            'labels' => [
                'name' => __('Event categories', 'ulms-university-gateway'),
                'singular_name' => __('Event category', 'ulms-university-gateway'),
                'search_items' => __('Search event categories', 'ulms-university-gateway'),
                'all_items' => __('All event categories', 'ulms-university-gateway'),
                'edit_item' => __('Edit event category', 'ulms-university-gateway'),
                'add_new_item' => __('Add event category', 'ulms-university-gateway'),
            ],
            'public' => true,
            'hierarchical' => true,
            'show_in_rest' => true,
            'show_admin_column' => true,
            'rewrite' => ['slug' => 'university-event-category'],
        ]);
    }


    /**
     * Register dynamic Gutenberg blocks backed by the same bounded public queries
     * as the standalone shortcodes.
     */
    public function register_blocks(): void
    {
        if (!function_exists('register_block_type')) {
            return;
        }

        wp_register_script(
            'ulms-wp-blocks-editor',
            plugins_url('assets/js/blocks.js', ULMS_WP_FILE),
            ['wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-server-side-render', 'wp-i18n'],
            ULMS_WP_VERSION,
            true
        );

        $blocks = [
            'university-identity' => [
                'title' => __('University Identity', 'ulms-university-gateway'),
                'description' => __('Display the configured institution name and tagline.', 'ulms-university-gateway'),
                'callback' => 'render_identity_block',
            ],
            'university-announcements' => [
                'title' => __('University Announcements', 'ulms-university-gateway'),
                'description' => __('Display published university announcements.', 'ulms-university-gateway'),
                'callback' => 'render_announcements',
            ],
            'academic-programmes' => [
                'title' => __('Academic Programmes', 'ulms-university-gateway'),
                'description' => __('Display the public academic programme catalogue.', 'ulms-university-gateway'),
                'callback' => 'render_programs',
            ],
            'university-departments' => [
                'title' => __('University Departments', 'ulms-university-gateway'),
                'description' => __('Display university departments and faculty affiliations.', 'ulms-university-gateway'),
                'callback' => 'render_departments',
            ],
            'university-events' => [
                'title' => __('University Events', 'ulms-university-gateway'),
                'description' => __('Display upcoming university events.', 'ulms-university-gateway'),
                'callback' => 'render_events',
            ],
        ];

        foreach ($blocks as $slug => $block) {
            register_block_type('ulms/' . $slug, [
                'api_version' => 3,
                'title' => $block['title'],
                'description' => $block['description'],
                'category' => 'widgets',
                'editor_script' => 'ulms-wp-blocks-editor',
                'attributes' => [
                    'limit' => [
                        'type' => 'number',
                        'default' => 10,
                    ],
                ],
                'supports' => [
                    'html' => false,
                ],
                'render_callback' => [$this, $block['callback']],
            ]);
        }
    }

    /**
     * Render the institution's configured public identity without exposing settings.
     *
     * @param array<string, mixed> $attributes
     */
    public function render_identity_block($attributes = []): string
    {
        $settings = get_option('ulms_wp_settings', []);
        if (!is_array($settings) || empty($settings['institution_name']) || !is_string($settings['institution_name'])) {
            return '<section class="ulms-wp-university" aria-label="' . esc_attr__('University identity', 'ulms-university-gateway') . '"><p>' .
                esc_html__('Set the public institution name in ULMS University Gateway settings.', 'ulms-university-gateway') .
                '</p></section>';
        }
        $name = $settings['institution_name'];
        $tagline = isset($settings['institution_tagline']) && is_string($settings['institution_tagline'])
            ? $settings['institution_tagline']
            : '';
        return '<section class="ulms-wp-university" aria-label="' . esc_attr__('University identity', 'ulms-university-gateway') . '"><h2>' .
            esc_html($name) . '</h2>' . ($tagline !== '' ? '<p>' . esc_html($tagline) . '</p>' : '') . '</section>';
    }

    public function register_program_meta_box(): void
    {
        add_meta_box(
            'ulms-wp-program-details',
            __('Programme details', 'ulms-university-gateway'),
            [$this, 'render_program_meta_box'],
            'ulms_program',
            'normal',
            'default'
        );
    }

    /**
     * @param WP_Post $post
     */
    public function render_program_meta_box($post): void
    {
        wp_nonce_field('ulms_wp_save_program_details', 'ulms_wp_program_nonce');
        $award = (string) get_post_meta($post->ID, self::PROGRAM_AWARD_META, true);
        $duration = (string) get_post_meta($post->ID, self::PROGRAM_DURATION_META, true);
        $mode = (string) get_post_meta($post->ID, self::PROGRAM_MODE_META, true);
        ?>
        <p>
            <label for="ulms-wp-program-award"><?php esc_html_e('Award or qualification', 'ulms-university-gateway'); ?></label>
            <input class="widefat" type="text" maxlength="120" id="ulms-wp-program-award" name="ulms_wp_program_award" value="<?php echo esc_attr($award); ?>" />
        </p>
        <p>
            <label for="ulms-wp-program-duration"><?php esc_html_e('Typical duration', 'ulms-university-gateway'); ?></label>
            <input class="widefat" type="text" maxlength="80" id="ulms-wp-program-duration" name="ulms_wp_program_duration" value="<?php echo esc_attr($duration); ?>" placeholder="<?php echo esc_attr__('e.g. 3 years', 'ulms-university-gateway'); ?>" />
        </p>
        <p>
            <label for="ulms-wp-program-mode"><?php esc_html_e('Study mode', 'ulms-university-gateway'); ?></label>
            <select class="widefat" id="ulms-wp-program-mode" name="ulms_wp_program_mode">
                <?php foreach (['' => __('Select a mode', 'ulms-university-gateway'), 'full_time' => __('Full time', 'ulms-university-gateway'), 'part_time' => __('Part time', 'ulms-university-gateway'), 'online' => __('Online', 'ulms-university-gateway'), 'blended' => __('Blended', 'ulms-university-gateway')] as $value => $label) : ?>
                    <option value="<?php echo esc_attr($value); ?>" <?php selected($mode, $value); ?>><?php echo esc_html($label); ?></option>
                <?php endforeach; ?>
            </select>
        </p>
        <?php
    }

    /**
     * Save public programme metadata only after a valid nonce and edit capability check.
     *
     * @param int $post_id
     * @param WP_Post $post
     */
    public function save_program_meta(int $post_id, $post): void
    {
        if (!isset($_POST['ulms_wp_program_nonce']) || !is_string($_POST['ulms_wp_program_nonce'])) {
            return;
        }
        $nonce = sanitize_text_field(wp_unslash($_POST['ulms_wp_program_nonce']));
        if (!wp_verify_nonce($nonce, 'ulms_wp_save_program_details') ||
            (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) ||
            wp_is_post_revision($post_id) ||
            !current_user_can('edit_post', $post_id)) {
            return;
        }

        $fields = [
            self::PROGRAM_AWARD_META => ['key' => 'ulms_wp_program_award', 'max' => 120],
            self::PROGRAM_DURATION_META => ['key' => 'ulms_wp_program_duration', 'max' => 80],
        ];
        foreach ($fields as $meta_key => $field) {
            $value = isset($_POST[$field['key']]) && is_string($_POST[$field['key']])
                ? substr(sanitize_text_field(wp_unslash($_POST[$field['key']])), 0, $field['max'])
                : '';
            if ($value !== '') {
                update_post_meta($post_id, $meta_key, $value);
            } else {
                delete_post_meta($post_id, $meta_key);
            }
        }

        $mode = isset($_POST['ulms_wp_program_mode']) && is_string($_POST['ulms_wp_program_mode'])
            ? sanitize_key(wp_unslash($_POST['ulms_wp_program_mode']))
            : '';
        if (in_array($mode, ['full_time', 'part_time', 'online', 'blended'], true)) {
            update_post_meta($post_id, self::PROGRAM_MODE_META, $mode);
        } else {
            delete_post_meta($post_id, self::PROGRAM_MODE_META);
        }
    }

    public function register_event_meta_box(): void
    {
        add_meta_box(
            'ulms-wp-event-details',
            __('Event details', 'ulms-university-gateway'),
            [$this, 'render_event_meta_box'],
            'ulms_event',
            'normal',
            'default'
        );
    }

    public function render_event_meta_box($post): void
    {
        wp_nonce_field('ulms_wp_save_event_details', 'ulms_wp_event_nonce');
        $start = (string) get_post_meta($post->ID, self::EVENT_START_META, true);
        $end = (string) get_post_meta($post->ID, self::EVENT_END_META, true);
        $venue = (string) get_post_meta($post->ID, self::EVENT_VENUE_META, true);
        ?>
        <p>
            <label for="ulms-wp-event-start"><?php esc_html_e('Start date and time', 'ulms-university-gateway'); ?></label>
            <input class="widefat" type="datetime-local" id="ulms-wp-event-start" name="ulms_wp_event_start" value="<?php echo esc_attr($start); ?>" />
        </p>
        <p>
            <label for="ulms-wp-event-end"><?php esc_html_e('End date and time', 'ulms-university-gateway'); ?></label>
            <input class="widefat" type="datetime-local" id="ulms-wp-event-end" name="ulms_wp_event_end" value="<?php echo esc_attr($end); ?>" />
        </p>
        <p>
            <label for="ulms-wp-event-venue"><?php esc_html_e('Venue', 'ulms-university-gateway'); ?></label>
            <input class="widefat" type="text" maxlength="180" id="ulms-wp-event-venue" name="ulms_wp_event_venue" value="<?php echo esc_attr($venue); ?>" />
        </p>
        <?php
    }

    /**
     * Save event metadata only after a valid editor nonce and capability check.
     *
     * @param int $post_id
     * @param WP_Post $post
     */
    public function save_event_meta(int $post_id, $post): void
    {
        if (!isset($_POST['ulms_wp_event_nonce']) || !is_string($_POST['ulms_wp_event_nonce'])) {
            return;
        }
        $nonce = sanitize_text_field(wp_unslash($_POST['ulms_wp_event_nonce']));
        if (!wp_verify_nonce($nonce, 'ulms_wp_save_event_details') ||
            (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) ||
            wp_is_post_revision($post_id) ||
            !current_user_can('edit_post', $post_id)) {
            return;
        }

        $start = isset($_POST['ulms_wp_event_start']) && is_string($_POST['ulms_wp_event_start'])
            ? sanitize_text_field(wp_unslash($_POST['ulms_wp_event_start']))
            : '';
        $end = isset($_POST['ulms_wp_event_end']) && is_string($_POST['ulms_wp_event_end'])
            ? sanitize_text_field(wp_unslash($_POST['ulms_wp_event_end']))
            : '';
        $venue = isset($_POST['ulms_wp_event_venue']) && is_string($_POST['ulms_wp_event_venue'])
            ? sanitize_text_field(wp_unslash($_POST['ulms_wp_event_venue']))
            : '';

        $date_pattern = '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/D';
        $valid_start = $this->is_valid_event_datetime($start, $date_pattern);
        $valid_range = $this->is_valid_event_range($start, $end, $date_pattern);
        if ($valid_start) {
            update_post_meta($post_id, self::EVENT_START_META, $start);
        } else {
            delete_post_meta($post_id, self::EVENT_START_META);
        }
        if ($valid_range) {
            update_post_meta($post_id, self::EVENT_END_META, $end);
        } else {
            delete_post_meta($post_id, self::EVENT_END_META);
        }
        if ($venue !== '') {
            update_post_meta($post_id, self::EVENT_VENUE_META, substr($venue, 0, 180));
        } else {
            delete_post_meta($post_id, self::EVENT_VENUE_META);
        }
    }

    public function render_announcements($attributes = []): string
    {
        return $this->render_content_list('ulms_announcement', 'ulms_announcements', __('University announcements', 'ulms-university-gateway'), $attributes);
    }

    public function render_programs($attributes = []): string
    {
        return $this->render_content_list('ulms_program', 'ulms_programs', __('Academic programmes', 'ulms-university-gateway'), $attributes);
    }

    public function render_departments($attributes = []): string
    {
        return $this->render_content_list('ulms_department', 'ulms_departments', __('Academic departments', 'ulms-university-gateway'), $attributes);
    }

    public function render_events($attributes = []): string
    {
        $attributes = shortcode_atts(['limit' => 10], $attributes, 'ulms_events');
        $limit = $this->normalize_limit($attributes['limit']);
        $query = new WP_Query([
            'post_type' => 'ulms_event',
            'post_status' => 'publish',
            'posts_per_page' => $limit,
            'meta_key' => self::EVENT_START_META, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Bounded event listing uses the indexed date value for chronological ordering.
            'orderby' => 'meta_value',
            'order' => 'ASC',
            'meta_query' => [[ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Bounded, capped public event listing filters on the stored event start time.
                'key' => self::EVENT_START_META,
                'value' => current_time('Y-m-d\TH:i'),
                'compare' => '>=',
                'type' => 'CHAR',
            ]],
            'no_found_rows' => true,
        ]);

        $html = '<section class="ulms-wp-standalone ulms-wp-events" aria-label="' . esc_attr__('Upcoming university events', 'ulms-university-gateway') . '"><ul>';
        if (!$query->have_posts()) {
            $html .= '<li>' . esc_html__('No upcoming events have been published.', 'ulms-university-gateway') . '</li>';
        }
        while ($query->have_posts()) {
            $query->the_post();
            $post_id = get_the_ID();
            $html .= '<li><article><h3><a href="' . esc_url(get_permalink()) . '">' . esc_html(get_the_title()) . '</a></h3>';
            $start = (string) get_post_meta($post_id, self::EVENT_START_META, true);
            $end = (string) get_post_meta($post_id, self::EVENT_END_META, true);
            $venue = (string) get_post_meta($post_id, self::EVENT_VENUE_META, true);
            if ($start !== '') {
                $html .= '<p><time datetime="' . esc_attr($start) . '">' . esc_html(mysql2date(get_option('date_format') . ' ' . get_option('time_format'), str_replace('T', ' ', $start))) . '</time>';
                if ($end !== '') {
                    $html .= ' – <time datetime="' . esc_attr($end) . '">' . esc_html(mysql2date(get_option('date_format') . ' ' . get_option('time_format'), str_replace('T', ' ', $end))) . '</time>';
                }
                $html .= '</p>';
            }
            if ($venue !== '') {
                $html .= '<p>' . esc_html__('Venue:', 'ulms-university-gateway') . ' ' . esc_html($venue) . '</p>';
            }
            $html .= $this->render_excerpt_or_content() . '</article></li>';
        }
        wp_reset_postdata();
        return $html . '</ul></section>';
    }

    /**
     * @param array<string, mixed> $attributes
     */
    private function render_content_list(string $post_type, string $shortcode, string $label, $attributes): string
    {
        $attributes = shortcode_atts(['limit' => 10], is_array($attributes) ? $attributes : [], $shortcode);
        $query = new WP_Query([
            'post_type' => $post_type,
            'post_status' => 'publish',
            'posts_per_page' => $this->normalize_limit($attributes['limit']),
            'orderby' => 'date',
            'order' => 'DESC',
            'no_found_rows' => true,
        ]);
        $html = '<section class="ulms-wp-standalone ulms-wp-' . esc_attr($post_type) . '" aria-label="' . esc_attr($label) . '"><ul>';
        if (!$query->have_posts()) {
            $html .= '<li>' . esc_html__('No published items are available.', 'ulms-university-gateway') . '</li>';
        }
        while ($query->have_posts()) {
            $query->the_post();
            $html .= '<li><article><h3><a href="' . esc_url(get_permalink()) . '">' . esc_html(get_the_title()) . '</a></h3>';
            $html .= '<p><time datetime="' . esc_attr(get_the_date('c')) . '">' . esc_html(get_the_date()) . '</time></p>';
            if ($post_type === 'ulms_program') {
                $award = (string) get_post_meta(get_the_ID(), self::PROGRAM_AWARD_META, true);
                $duration = (string) get_post_meta(get_the_ID(), self::PROGRAM_DURATION_META, true);
                $mode = (string) get_post_meta(get_the_ID(), self::PROGRAM_MODE_META, true);
                $mode_labels = ['full_time' => __('Full time', 'ulms-university-gateway'), 'part_time' => __('Part time', 'ulms-university-gateway'), 'online' => __('Online', 'ulms-university-gateway'), 'blended' => __('Blended', 'ulms-university-gateway')];
                if ($award !== '') {
                    $html .= '<p>' . esc_html__('Award:', 'ulms-university-gateway') . ' ' . esc_html($award) . '</p>';
                }
                if ($duration !== '') {
                    $html .= '<p>' . esc_html__('Duration:', 'ulms-university-gateway') . ' ' . esc_html($duration) . '</p>';
                }
                if (isset($mode_labels[$mode])) {
                    $html .= '<p>' . esc_html__('Study mode:', 'ulms-university-gateway') . ' ' . esc_html($mode_labels[$mode]) . '</p>';
                }
            }
            $html .= $this->render_excerpt_or_content() . '</article></li>';
        }
        wp_reset_postdata();
        return $html . '</ul></section>';
    }

    private function is_valid_event_datetime(string $value, string $pattern): bool
    {
        if (!preg_match($pattern, $value)) {
            return false;
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d\\TH:i', $value);
        $errors = DateTimeImmutable::getLastErrors();
        return $date !== false && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0)) &&
            $date->format('Y-m-d\\TH:i') === $value;
    }

    /**
     * An event end must be a valid calendar datetime no earlier than its start.
     * An end without a valid start is rejected rather than stored as an orphan.
     */
    private function is_valid_event_range(string $start, string $end, string $pattern): bool
    {
        return $this->is_valid_event_datetime($start, $pattern) &&
            $this->is_valid_event_datetime($end, $pattern) &&
            $end >= $start;
    }

    private function render_excerpt_or_content(): string
    {
        $excerpt = get_the_excerpt();
        if ($excerpt === '') {
            $excerpt = wp_trim_words(wp_strip_all_tags(get_the_content()), 35);
        }
        return $excerpt !== '' ? '<p>' . esc_html($excerpt) . '</p>' : '';
    }

    private function normalize_limit($limit): int
    {
        $limit = absint($limit);
        return max(1, min(25, $limit));
    }
}
