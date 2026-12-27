import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const bootstrap = await readFile(new URL('ulms-wp.php', root), 'utf8');
const client = await readFile(new URL('includes/class-ulms-wp-api-client.php', root), 'utf8');
const plugin = await readFile(new URL('includes/class-ulms-wp-plugin.php', root), 'utf8');
const oidc = await readFile(new URL('includes/class-ulms-wp-oidc-client.php', root), 'utf8');
const standalone = await readFile(new URL('includes/class-ulms-wp-standalone.php', root), 'utf8');
const publicAnnouncements = await readFile(new URL('includes/class-ulms-wp-public-announcements.php', root), 'utf8');
const blocks = await readFile(new URL('assets/js/blocks.js', root), 'utf8');

test('plugin declares expected identity and version', () => {
  assert.match(bootstrap, /Plugin Name:\s*ULMS University Gateway/);
  assert.match(bootstrap, /Version:\s*0\.1\.0/);
  assert.match(bootstrap, /if \(!defined\('ABSPATH'\)\)/);
  assert.match(bootstrap, /class-ulms-wp-standalone\.php/);
  assert.match(bootstrap, /ULMS_WP_Standalone/);
});

test('API client restricts URL to HTTPS and rejects embedded credentials', () => {
  assert.match(client, /\$parts\['scheme'\].*https/s);
  assert.match(client, /isset\(\$parts\['user'\]\)/);
  assert.match(client, /isset\(\$parts\['pass'\]\)/);
});

test('liveness request uses fixed path, TLS verification, timeout and no redirects', () => {
  assert.match(client, /\/api\/health\/live/);
  assert.match(client, /'sslverify'\s*=>\s*true/);
  assert.match(client, /'timeout'\s*=>\s*5/);
  assert.match(client, /'redirection'\s*=>\s*0/);
});

test('admin action requires capability and nonce; shortcode escapes output', () => {
  assert.match(plugin, /current_user_can\('manage_options'\)/);
  assert.match(plugin, /check_admin_referer\('ulms_wp_check_connection'\)/);
  assert.match(plugin, /esc_html\(\(string\) \$settings\['institution_name'\]\)/);
});

test('v1 transport is tenant-scoped, read-only and does not store credentials in shared settings', () => {
  assert.match(client, /\/api\/v1/);
  assert.match(client, /Authorization'\s*=>\s*'Bearer '/);
  assert.match(client, /'X-Tenant-ID'/);
  assert.match(client, /\/api\/auth\/session/);
  assert.match(client, /\/api\/auth\/logout/);
  assert.match(client, /\/student\/me\/profile/);
  assert.match(client, /\/student\/me\/enrollments/);
  assert.match(client, /\/student\/me\/available-offerings/);
  assert.match(client, /\/student\/me\/released-results/);
  assert.match(client, /\/admissions\/me\/applications/);
  assert.match(client, /\/notifications\/me/);
  assert.match(client, /\/admissions\/applications/);
  assert.match(client, /function post_v1/);
  assert.match(client, /\/academic\/courses/);
  assert.match(client, /\/academic\/calendars/);
  assert.match(client, /\/admissions\/intakes/);
  assert.match(plugin, /encrypt_token/);
  assert.match(plugin, /add_option\(\$registry_key, \$user_id/);
  assert.match(plugin, /ulms_wp_oidc_link_/);
  assert.match(plugin, /wp_privacy_personal_data_exporters/);
  assert.match(plugin, /wp_privacy_personal_data_erasers/);
  assert.match(plugin, /handle_wordpress_logout/);
  assert.match(plugin, /get_auth_session/);
  assert.match(plugin, /delete_transient\(\$transient_key\)/);
  assert.match(plugin, /current_user_can\('read'\)/);
  assert.match(plugin, /wp_nonce_url\(admin_url\('admin-post.php\?action=ulms_wp_oidc_start'\)/);
  assert.doesNotMatch(client + plugin, /MONGODB_URI|password\s*=/i);
});

test('OIDC client uses discovery, Authorization Code + PKCE S256 and validates signed identity tokens', () => {
  assert.match(oidc, /code_challenge_method' => 'S256'/);
  assert.match(oidc, /grant_type' => 'authorization_code'/);
  assert.match(oidc, /openssl_verify/);
  assert.match(oidc, /hash_equals\(\$expected_nonce/);
  assert.match(oidc, /verify_access_token_subject/);
  assert.match(oidc, /hash_equals\(\$subject, \$access_subject\)/);
  assert.match(oidc, /at_hash/);
  assert.doesNotMatch(oidc, /['"]client_secret['"]\s*=>|['"]refresh_token['"]\s*=>/i);
});

test('WordPress portals call only allowlisted read-only routes and render allowlisted fields', () => {
  assert.match(plugin, /\[ulms_portal\]/);
  assert.match(plugin, /\[ulms_student_portal\]/);
  assert.match(plugin, /\[ulms_applicant_portal\]/);
  assert.match(plugin, /ulms_notifications/);
  assert.match(plugin, /\/notifications\/me/);
  assert.match(plugin, /render_notifications_section/);
  assert.match(plugin, /handle_mark_notification_read/);
  assert.match(plugin, /check_admin_referer\('ulms_wp_mark_notification_read_/);
  assert.match(plugin, /Mark as read/);
  assert.match(plugin, /ulms_notification_preferences/);
  assert.match(plugin, /handle_save_notification_preferences/);
  assert.match(client, /expectedUpdatedAt/);
  assert.match(client, /put_notification_preferences/);
  assert.ok(client.includes('/notifications/preferences/me'));
  assert.match(client, /'method' => 'PUT'/);
  assert.match(client, /patch_notification_read/);
  assert.match(client, /'method'\s*=>\s*'PATCH'/);
  assert.match(plugin, /handle_admissions_application/);
  assert.match(plugin, /confirm_details/);
  assert.match(plugin, /render_applicant_portal_shortcode/);
  assert.match(plugin, /render_student_portal_shortcode/);
  assert.match(plugin, /My released academic results/);
  assert.match(plugin, /\/academic\/courses/);
  assert.match(plugin, /\/academic\/calendars/);
  assert.match(plugin, /\/admissions\/intakes/);
  assert.match(plugin, /\['code', 'title', 'description'/);
  assert.match(plugin, /esc_html\(\$value\)/);
});

test('standalone university publishing modules register native content types and safe shortcodes', () => {
  for (const type of ['ulms_announcement', 'ulms_program', 'ulms_department', 'ulms_event']) {
    assert.match(standalone, new RegExp(type));
  }
  for (const taxonomy of ['ulms_faculty', 'ulms_program_level', 'ulms_event_category']) {
    assert.match(standalone, new RegExp(taxonomy));
  }
  for (const shortcode of ['ulms_announcements', 'ulms_programs', 'ulms_departments', 'ulms_events']) {
    assert.match(standalone, new RegExp(shortcode));
  }
  assert.match(standalone, /'show_in_rest'\s*=>\s*true/);
  assert.match(standalone, /wp_verify_nonce/);
  assert.match(standalone, /current_user_can\('edit_post'/);
  assert.match(standalone, /ulms_wp_save_program_details/);
  assert.match(standalone, /PROGRAM_AWARD_META/);
  assert.match(standalone, /PROGRAM_DURATION_META/);
  assert.match(standalone, /PROGRAM_MODE_META/);
  assert.match(standalone, /in_array\(\$mode, \['full_time', 'part_time', 'online', 'blended'\], true\)/);
  assert.match(standalone, /esc_html\(get_the_title\(\)\)/);
  assert.match(standalone, /esc_url\(get_permalink\(\)\)/);
  assert.match(standalone, /max\(1, min\(25/);
  assert.match(standalone, /editor_script'\s*=>\s*'ulms-wp-blocks-editor'/);
  assert.match(blocks, /registerBlockType/);
  assert.match(blocks, /university-identity/);
  assert.match(blocks, /ServerSideRender/);
  assert.match(blocks, /min:\s*1/);
  assert.match(blocks, /max:\s*25/);
});

test('public announcements adapter is registered and uses server-side credentials', async () => {
  assert.match(publicAnnouncements, /ulms_public_announcements/);
  assert.match(publicAnnouncements, /ulms_wp_public_api_credentials/);
  assert.match(publicAnnouncements, /get_transient/);
  assert.match(publicAnnouncements, /set_transient/);
  assert.match(publicAnnouncements, /esc_html/);
  assert.match(publicAnnouncements, /esc_attr/);
  assert.doesNotMatch(publicAnnouncements, /localize_script|wp_add_inline_script/);
  assert.ok(client.includes("'/communications/announcements'"));
  assert.match(bootstrap, /class-ulms-wp-public-announcements.php/);
});

test('notification preferences rebuild a validated allowlist of scalar values', () => {
  assert.match(plugin, /sanitize_text_field\(\$raw_row\[\$channel\]\)/);
  assert.match(plugin, /array_diff\(array_keys\(\$raw_preferences\), \$categories\)/);
  assert.match(plugin, /array_diff\(array_keys\(\$raw_row\), \$channels\)/);
  assert.doesNotMatch(plugin, /map_deep\(wp_unslash\(\$_POST\['preferences'\]\)/);
});
