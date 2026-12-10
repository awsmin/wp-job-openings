<?php
/**
 * Plugin Name: HireZoot
 * Plugin URI: https://hirezoot.com/
 * Description: HireZoot (formerly WP Job Openings) makes hiring simple. Add job listings, publish a clean careers page, and manage applications without leaving WordPress.
 * Author: AWSM Innovations
 * Author URI: https://awsm.in/
 * Version: 4.3.2
 * Requires at least: 6.0
 * Requires PHP: 5.6
 * License: GPLv2
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text domain: wp-job-openings
 * Domain Path: /languages
 */
/**
 * HireZoot
 *
 * HireZoot (formerly WP Job Openings) makes hiring simple. Add job listings, publish a clean careers page, and manage applications without leaving WordPress.
 *
 * @package wp-job-openings
 */

// Exit if accessed directly
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Plugin Constants
if ( ! defined( 'AWSM_JOBS_PLUGIN_BASENAME' ) ) {
	define( 'AWSM_JOBS_PLUGIN_BASENAME', plugin_basename( __FILE__ ) );
}
if ( ! defined( 'AWSM_JOBS_PLUGIN_DIR' ) ) {
	define( 'AWSM_JOBS_PLUGIN_DIR', untrailingslashit( plugin_dir_path( __FILE__ ) ) );
}
if ( ! defined( 'AWSM_JOBS_PLUGIN_URL' ) ) {
	define( 'AWSM_JOBS_PLUGIN_URL', untrailingslashit( plugin_dir_url( __FILE__ ) ) );
}
if ( ! defined( 'AWSM_JOBS_PLUGIN_VERSION' ) ) {
	define( 'AWSM_JOBS_PLUGIN_VERSION', '4.3.2' );
}
if ( ! defined( 'AWSM_JOBS_UPLOAD_DIR_NAME' ) ) {
	define( 'AWSM_JOBS_UPLOAD_DIR_NAME', 'awsm-job-openings' );
}
if ( ! defined( 'AWSM_JOBS_DEBUG' ) ) {
	define( 'AWSM_JOBS_DEBUG', false );
}
if ( ! defined( 'AWSM_JOBS_SITE_URL' ) ) {
	define( 'AWSM_JOBS_SITE_URL', 'https://hirezoot.com' );
}
if ( ! defined( 'AWSM_JOBS_DOCS_URL' ) ) {
	define( 'AWSM_JOBS_DOCS_URL', 'https://docs.hirezoot.com' );
}
if ( ! defined( 'AWSM_JOBS_ROADMAP_URL' ) ) {
	define( 'AWSM_JOBS_ROADMAP_URL', 'https://roadmap.hirezoot.com' );
}

// Helper functions
require_once AWSM_JOBS_PLUGIN_DIR . '/inc/helper-functions.php';
if ( function_exists( 'register_block_type' ) ) {
	require_once AWSM_JOBS_PLUGIN_DIR . '/blocks/class-awsm-job-guten-blocks.php';
}

class AWSM_Job_Openings {
	private static $instance = null;

	private static $rating_notice_active = false;

	protected $unique_listing_id = 1;

	public $awsm_core = null;

	public $awsm_form = null;

	public function __construct() {
		// Require Classes.
		self::load_classes();

		// Initialize Classes.
		$this->awsm_core = AWSM_Job_Openings_Core::init();
		AWSM_Job_Openings_UI_Builder::init();
		$this->awsm_form = AWSM_Job_Openings_Form::init();
		AWSM_Job_Openings_Mail_Customizer::init();
		AWSM_Job_Openings_Filters::init();
		if ( is_admin() ) {
			AWSM_Job_Openings_Overview::init();
			AWSM_Job_Openings_Meta::init();
			AWSM_Job_Openings_Settings::init( $this->awsm_core );
			AWSM_Job_Openings_Info::init();
		}

		add_action( 'plugins_loaded', array( $this, 'upgrade' ) );
		add_action( 'after_setup_theme', array( $this, 'template_functions' ) );
		add_action( 'init', array( $this, 'init_actions' ) );
		add_action( 'init', array( $this, 'register_react_jsx_runtime' ) );
		add_action( 'wp_head', array( $this, 'awsm_wp_head' ) );
		add_action( 'awsm_check_for_expired_jobs', array( $this, 'check_date_and_change_status' ) );
		add_action( 'awsm_jobs_email_digest', array( $this, 'send_email_digest' ) );
		// Not gated behind is_admin(): the block editor's Job Expiry panel saves
		// awsm_job_expiry via a REST API request, where is_admin() is false, so
		// the save_post-based recalculation in awsm_job_save_post() never runs.
		// rest_after_insert fires only after ALL of the request's registered post
		// meta (including both awsm_set_exp_list and awsm_job_expiry together)
		// has already been committed, so both values are guaranteed fresh here.
		add_action( 'rest_after_insert_awsm_job_openings', array( $this, 'sync_job_status_with_expiry' ), 10, 1 );
		add_action( 'awsm_job_application_submitted', array( $this, 'plugin_rating_check' ) );
		// Not gated behind is_admin(): applications are also deleted from WP-CLI,
		// WP-Cron (wp_scheduled_delete empties the trash) and other plugins. If the
		// resume is not deleted here, core reparents it to the published job, which
		// makes it readable through the REST media endpoint.
		add_action( 'before_delete_post', array( $this, 'delete_attachment_post' ) );
		add_action( 'wp_loaded', array( $this, 'register_scripts' ) );
		add_action( 'wp_enqueue_scripts', array( $this, 'awsm_enqueue_scripts' ) );
		add_action( 'template_redirect', array( $this, 'redirect_attachment_page' ), 1 );
		add_action( 'widgets_init', array( $this, 'register_widgets' ) );
		add_action( 'wp_ajax_awsm_view_count', array( $this, 'job_views_handler' ) );
		add_action( 'wp_ajax_nopriv_awsm_view_count', array( $this, 'job_views_handler' ) );
		add_action( 'wp_footer', array( $this, 'display_structured_data' ) );
		$this->admin_actions();

		add_filter( 'body_class', array( $this, 'body_classes' ) );
		add_filter( 'the_content', array( $this, 'awsm_jobs_content' ), 100 );
		add_filter( 'single_template', array( $this, 'jobs_single_template' ) );
		add_filter( 'archive_template', array( $this, 'jobs_archive_template' ) );
		add_filter( 'wp_robots', array( $this, 'no_robots' ) );
		$this->admin_filters();
		add_shortcode( 'awsmjobs', array( $this, 'awsm_jobs_shortcode' ) );
		add_action( 'transition_post_status', array( $this, 'expiry_notification_handler' ), 10, 3 );
		add_filter( 'display_post_states', array( $this, 'display_job_post_states' ), 10, 2 );
	}

	public static function init() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	public static function load_classes() {
		$prefix  = 'class-awsm-job-openings';
		$classes = array( 'core', 'ui-builder', 'filters', 'mail-customizer', 'form', 'third-party', 'block', 'elementor' );
		foreach ( $classes as $class ) {
			require_once AWSM_JOBS_PLUGIN_DIR . "/inc/{$prefix}-{$class}.php";
		}
		if ( is_admin() ) {
			$classes = array( 'overview', 'meta', 'settings', 'info' );
			foreach ( $classes as $class ) {
				require_once AWSM_JOBS_PLUGIN_DIR . "/admin/{$prefix}-{$class}.php";
			}
		}
	}

	public function activate() {
		$this->register_default_settings();
		$this->awsm_core->register();
		$this->insert_default_specs_terms();
		$this->create_page_when_activate();
		flush_rewrite_rules();
		$this->setup_page_init();
	}

	public function deactivate() {
		$this->clear_transients();
		$this->clear_cron_jobs();
		$this->awsm_core->unregister();
		flush_rewrite_rules();
	}

	public function pro_version_admin_notice() {
		?>
		<div class="notice notice-warning is-dismissible">
			<p>
				<?php
					$req_plugin = sprintf( '<strong>%s</strong>', esc_html__( 'HireZoot', 'wp-job-openings' ) );
					$plugin     = sprintf( '<strong>%s</strong>', esc_html__( 'Pro Pack', 'wp-job-openings' ) );

					/* translators: %1$s: main plugin, %2$s: add-on plugin */
					printf( esc_html__( 'Update recommended: Update the %2$s Addon to the latest version to use all features with this version of %1$s, including advanced Job Schema management.', 'wp-job-openings' ), $req_plugin, $plugin ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				?>
			</p>
		</div>
		<?php
	}

	public function check_addon_versions() {
		$this->check_pro_version_for_free_plugin();
		$this->check_job_alerts_version();
		$this->handle_docs_viewer_conflict();
	}

	public function check_pro_version_for_free_plugin() {
		if ( defined( 'AWSM_JOBS_PRO_PLUGIN_BASENAME' ) ) {
			if ( is_plugin_active( AWSM_JOBS_PRO_PLUGIN_BASENAME ) ) {
				$pro_plugin_path = WP_PLUGIN_DIR . '/' . AWSM_JOBS_PRO_PLUGIN_BASENAME;
				if ( file_exists( $pro_plugin_path ) ) {
					$plugin_data = get_plugin_data( $pro_plugin_path );
					$pro_version = $plugin_data['Version'];

					$required_pro_version = '4.0';

					// A Pro Pack without Job Schema support can still be 4.0.x, so also detect
					// the missing feature directly instead of relying on the version number.
					$has_schema_support = class_exists( 'AWSM_Job_Openings_Pro_Schema' );

					if ( version_compare( $pro_version, $required_pro_version, '<' ) || ! $has_schema_support ) {
						add_action( 'admin_notices', array( $this, 'pro_version_admin_notice' ) );
					}
				}
			}
		}
	}

	public function check_job_alerts_version() {
		$job_alerts_basename = 'job-alerts-for-wp-job-openings/job-alerts.php';
		if ( is_plugin_active( $job_alerts_basename ) ) {
			$job_alerts_path = WP_PLUGIN_DIR . '/' . $job_alerts_basename;
			if ( file_exists( $job_alerts_path ) ) {
				$plugin_data             = get_plugin_data( $job_alerts_path );
				$job_alerts_version      = $plugin_data['Version'];
				$required_alerts_version = '1.1.9';
				if ( version_compare( $job_alerts_version, $required_alerts_version, '<' ) ) {
					add_action( 'admin_notices', array( $this, 'job_alerts_version_admin_notice' ) );
				}
			}
		}
	}

	public function job_alerts_version_admin_notice() {
		$job_alerts_basename = 'job-alerts-for-wp-job-openings/job-alerts.php';
		$update_url          = wp_nonce_url(
			self_admin_url( 'update.php?action=upgrade-plugin&plugin=' . $job_alerts_basename ),
			'upgrade-plugin_' . $job_alerts_basename
		);
		?>
		<div class="notice notice-warning is-dismissible">
			<p>
				<?php
				$plugin = sprintf( '<strong>%s</strong>', esc_html__( 'Job Alerts Add-on for HireZoot', 'wp-job-openings' ) );
				/* translators: %s: plugin name */
				printf( esc_html__( 'Please update the %s plugin to version 1.1.9 or higher to ensure full compatibility.', 'wp-job-openings' ), $plugin ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				echo ' ';
				printf(
					'<a href="%s" class="button button-small update-now">%s</a>',
					esc_url( $update_url ),
					esc_html__( 'Update Now', 'wp-job-openings' )
				);
				?>
			</p>
		</div>
		<?php
	}

	public static function log( $data, $prefix = '' ) {
		if ( defined( 'WP_DEBUG' ) && WP_DEBUG && defined( 'WP_DEBUG_LOG' ) && WP_DEBUG_LOG && defined( 'AWSM_JOBS_DEBUG' ) && AWSM_JOBS_DEBUG ) {
			if ( is_string( $data ) ) {
				error_log( 'HireZoot:' . $prefix . ': ' . $data );
			} else {
				error_log( 'HireZoot:' . $prefix . ': ' . json_encode( $data, JSON_PRETTY_PRINT ) );
			}
		}
	}

	private function register_default_settings() {
		if ( ! class_exists( 'AWSM_Job_Openings_Settings' ) ) {
			require_once AWSM_JOBS_PLUGIN_DIR . '/admin/class-awsm-job-openings-settings.php';
		}
		AWSM_Job_Openings_Settings::register_defaults();
	}

	private function insert_default_specs_terms() {
		if ( get_option( 'awsm_jobs_insert_default_specs_terms' ) == 1 ) {
			return;
		}
		$specs = get_option( 'awsm_jobs_filter' );
		$this->awsm_jobs_taxonomies( $specs );
		$this->insert_specs_terms( $specs );
		$this->update_specs_terms_order( $specs );
		update_option( 'awsm_jobs_insert_default_specs_terms', 1 );
	}

	public function setup_page_init() {
		$plugin_version = get_option( 'awsm_jobs_plugin_version' );
		$company_name   = get_option( 'awsm_job_company_name' );
		if ( empty( $plugin_version ) && empty( $company_name ) ) {
			set_transient( '_awsm_activation_redirect', true, MINUTE_IN_SECONDS );
		}
	}

	private function clear_transients() {
		delete_transient( '_awsm_activation_redirect' );
		delete_transient( '_awsm_add_ons_data' );
	}

	public function upgrade() {

		if ( intval( get_option( 'awsm_jobs_upgrade_count' ) ) !== 1 ) {
			$upload_dir = wp_upload_dir();
			$base_dir   = trailingslashit( $upload_dir['basedir'] );
			$upload_dir = $base_dir . AWSM_JOBS_UPLOAD_DIR_NAME;
			$this->index_to_upload_dir( $upload_dir );
			update_option( 'awsm_jobs_upgrade_count', 1 );
		}

		if ( AWSM_JOBS_PLUGIN_VERSION === '4.0.0' ) {
			$footer_updated = get_option( 'awsm_jobs_footer_text_migrated', 0 );
			if ( intval( $footer_updated ) !== 1 ) {
				$settings = get_option( 'awsm_jobs_notification_customizer' );
				if ( $settings && isset( $settings['footer_text'] ) ) {
					if ( strpos( $settings['footer_text'], 'WP Job Openings' ) !== false ) {
						$settings['footer_text'] = str_replace( 'WP Job Openings', 'HireZoot', $settings['footer_text'] );
						update_option( 'awsm_jobs_notification_customizer', $settings );
					}
				}

				update_option( 'awsm_jobs_footer_text_migrated', 1 );
			}
		}

		// Only update stored version if it's less than current (upgrade)
		$stored_version  = get_option( 'awsm_jobs_plugin_version' );
		$current_version = AWSM_JOBS_PLUGIN_VERSION;

		if ( ! $stored_version || version_compare( $current_version, $stored_version, '>' ) ) {
			update_option( 'awsm_jobs_plugin_version', $current_version );
		}
	}

	public function check_downgrade() {
		$stored_version  = get_option( 'awsm_jobs_plugin_version' );
		$current_version = defined( 'AWSM_JOBS_PLUGIN_VERSION' ) ? AWSM_JOBS_PLUGIN_VERSION : null;

		if ( $stored_version && $current_version && version_compare( $current_version, $stored_version, '<' ) ) {
			add_action( 'admin_notices', array( $this, 'show_downgrade_notice' ) );
		}
	}

	public function show_downgrade_notice() {
		?>
		<div class="notice notice-warning is-dismissible">
			<p>
				<strong><?php esc_html_e( 'Warning:', 'wp-job-openings' ); ?></strong>
				<?php esc_html_e( 'You have activated an older version of HireZoot than previously installed. This may cause data conflicts or unexpected behaviour.', 'wp-job-openings' ); ?>
			</p>
		</div>
		<?php
	}

	public function index_to_upload_dir( $dir ) {
		$index_file = $dir . '/index.php';
		if ( ! file_exists( $index_file ) ) {
			file_put_contents( $index_file, "<?php\n\n//Silence is golden.\n" );
		}
		$sub_dirs = array_filter( glob( $dir . '/*' ), 'is_dir' );
		foreach ( $sub_dirs as $sub_dir ) {
			$this->index_to_upload_dir( $sub_dir );
		}
	}

	public function template_functions() {
		include_once AWSM_JOBS_PLUGIN_DIR . '/inc/template-functions.php';
		include_once AWSM_JOBS_PLUGIN_DIR . '/inc/template-functions-block.php';
	}

	public function init_actions() {
		$this->awsm_openings_cron_job();
		$this->unregister_awsm_jobs_taxonomies();
		$this->awsm_jobs_taxonomies();
		$this->awsm_custom_expired_status();
		$this->register_job_expiry_meta();
	}

	/**
	 * Register the `react-jsx-runtime` script on WordPress versions that
	 * don't provide it (core added it in 6.6).
	 *
	 * The @wordpress/scripts builds in blocks/build (and Pro Pack's) list
	 * `react-jsx-runtime` as a dependency. When a dependency isn't
	 * registered, WordPress silently drops the dependent script, so on
	 * WP 6.0-6.5 the Job Overview / Expiry Rules panels, Pro Pack's panels
	 * chained on them, and the Job Openings block never load. The bundled
	 * file is core's own copy (React 18.3.1, wp-includes/js/dist/vendor);
	 * it only wraps the window.React that WP already loads.
	 *
	 * @since 4.3.0
	 */
	public function register_react_jsx_runtime() {
		if ( wp_script_is( 'react-jsx-runtime', 'registered' ) ) {
			return;
		}
		wp_register_script(
			'react-jsx-runtime',
			AWSM_JOBS_PLUGIN_URL . '/assets/js/vendor/react-jsx-runtime.min.js',
			array( 'react' ),
			'18.3.1',
			true
		);
	}

	/**
	 * Expose the Job Expiry fields to the REST API so the block editor's
	 * Save request can persist them directly as post meta.
	 */
	public function register_job_expiry_meta() {
		$args = array(
			'type'              => 'string',
			'single'            => true,
			'default'           => '',
			'sanitize_callback' => 'sanitize_text_field',
			'auth_callback'     => function ( $allowed, $meta_key, $post_id ) {
				return current_user_can( 'edit_post', $post_id );
			},
			'show_in_rest'      => true,
		);

		register_post_meta( 'awsm_job_openings', 'awsm_set_exp_list', $args );
		register_post_meta( 'awsm_job_openings', 'awsm_job_expiry', $args );
		register_post_meta( 'awsm_job_openings', 'awsm_exp_list_display', $args );
	}

	/**
	 * Enqueue the Job Status Gutenberg sidebar panel on the block editor
	 * screen for Job Openings, replacing the classic Job Status metabox
	 * with a native panel that fetches the same server-rendered markup
	 * over admin-ajax (see AWSM_Job_Openings_Meta::ajax_job_status_panel()),
	 * so it stays first in the sidebar ahead of Job Expiry.
	 */
	public function enqueue_job_status_panel() {
		$screen = get_current_screen();
		if ( ! $screen || $screen->post_type !== 'awsm_job_openings' ) {
			return;
		}

		$asset_file = AWSM_JOBS_PLUGIN_DIR . '/blocks/build/job-status-panel.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			return;
		}
		$asset = include $asset_file;

		wp_enqueue_script(
			'awsm-job-status-panel',
			AWSM_JOBS_PLUGIN_URL . '/blocks/build/job-status-panel.js',
			array_merge( $asset['dependencies'], array( 'wp-plugins', 'wp-edit-post', 'wp-data' ) ),
			$asset['version'],
			true
		);
		wp_set_script_translations( 'awsm-job-status-panel', 'wp-job-openings', AWSM_JOBS_PLUGIN_DIR . '/languages' );

		wp_localize_script(
			'awsm-job-status-panel',
			'awsmJobStatusPanel',
			array(
				'ajaxUrl' => admin_url( 'admin-ajax.php' ),
				'nonce'   => wp_create_nonce( 'awsm_job_status_panel' ),
			)
		);
	}

	/**
	 * Enqueue the Job Expiry Gutenberg sidebar panel on the block editor
	 * screen for Job Openings, replacing the classic Job Expiry metabox
	 * with a native `DateTimePicker`-based panel.
	 */
	public function enqueue_job_expiry_panel() {
		$screen = get_current_screen();
		if ( ! $screen || $screen->post_type !== 'awsm_job_openings' ) {
			return;
		}

		$asset_file = AWSM_JOBS_PLUGIN_DIR . '/blocks/build/job-expiry-panel.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			return;
		}
		$asset = include $asset_file;

		wp_enqueue_script(
			'awsm-job-expiry-panel',
			AWSM_JOBS_PLUGIN_URL . '/blocks/build/job-expiry-panel.js',
			// 'awsm-job-status-panel' is listed purely to force script execution
			// order — PluginDocumentSettingPanel entries render in
			// registerPlugin() call order, so this keeps "Job Expiry" appearing
			// after "Job Status" in the sidebar instead of leaving it to
			// incidental enqueue timing (mirrors how Pro Pack's
			// job-display-options-panel depends on this same handle to render
			// after Job Expiry).
			array_merge( $asset['dependencies'], array( 'wp-plugins', 'wp-edit-post', 'wp-core-data', 'awsm-job-status-panel' ) ),
			$asset['version'],
			true
		);
		wp_set_script_translations( 'awsm-job-expiry-panel', 'wp-job-openings', AWSM_JOBS_PLUGIN_DIR . '/languages' );
		wp_add_inline_script(
			'awsm-job-expiry-panel',
			'window.awsmJobExpiryPanel = ' . wp_json_encode( array( 'jobsTimezoneOffset' => self::get_jobs_timezone_offset() ) ) . ';',
			'before'
		);

		wp_enqueue_style(
			'awsm-job-expiry-panel',
			AWSM_JOBS_PLUGIN_URL . '/blocks/build/style-job-expiry-panel.css',
			array( 'wp-components' ),
			$asset['version']
		);
	}

	public function admin_actions() {
		if ( is_admin() ) {
			add_action( 'admin_enqueue_scripts', array( $this, 'awsm_admin_enqueue_scripts' ) );
			add_action( 'enqueue_block_editor_assets', array( $this, 'enqueue_job_status_panel' ) );
			add_action( 'enqueue_block_editor_assets', array( $this, 'enqueue_job_expiry_panel' ) );
			add_action( 'admin_head', array( $this, 'admin_head_actions' ) );
			add_action( 'edit_form_top', array( $this, 'awsm_admin_single_subtitle' ) );
			add_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100, 2 );
			add_action( 'restrict_manage_posts', array( $this, 'awsm_admin_filtering_posts' ) );
			add_action( 'before_awsm_job_settings_init', array( $this, 'no_script_msg' ) );
			add_action( 'wp_ajax_awsm_plugin_rating', array( $this, 'plugin_rating' ) );
			add_action( 'admin_notices', array( $this, 'awsm_job_plugin_notices' ) );
			// Add custom status to status dropdown under post submit meta box (existing and new) for job openings.
			add_action( 'admin_footer-post.php', array( $this, 'job_submit_meta_box_custom_status' ) );
			add_action( 'admin_footer-post-new.php', array( $this, 'job_submit_meta_box_custom_status' ) );
			add_action( 'admin_init', array( $this, 'check_addon_versions' ) );
			add_filter( 'pre_activate_plugin', array( $this, 'block_docs_viewer_activation' ) );
		}
	}

	public function admin_head_actions() {
		$this->awsm_admin_single_title();
		$this->awsm_job_application_screen_layout();
	}

	public function admin_filters() {
		if ( is_admin() ) {
			add_filter( 'plugin_action_links_' . AWSM_JOBS_PLUGIN_BASENAME, array( $this, 'awsm_quick_settings' ) );
			add_filter( 'manage_awsm_job_openings_posts_columns', array( $this, 'awsm_job_custom_column_member' ) );
			add_filter( 'manage_awsm_job_openings_posts_custom_column', array( $this, 'awsm_job_custom_column_member_data' ), 10, 2 );
			add_filter( 'manage_awsm_job_application_posts_columns', array( $this, 'awsm_job_application_manage' ) );
			add_filter( 'manage_awsm_job_application_posts_custom_column', array( $this, 'awsm_job_application_manage_custom_data' ), 10, 2 );
			add_filter( 'parse_query', array( $this, 'awsm_admin_filter_posts' ) );
			add_filter( 'months_dropdown_results', array( $this, 'awsm_job_month_dropdown' ), 10, 2 );
			add_filter( 'views_edit-awsm_job_openings', array( $this, 'modified_post_status_filter' ) );
			add_filter( 'views_edit-awsm_job_application', array( $this, 'awsm_job_application_action_links' ) );
			add_filter( 'bulk_actions-edit-awsm_job_application', array( $this, 'awsm_job_application_bulk_actions' ) );
			add_filter( 'post_row_actions', array( $this, 'awsm_posts_row_actions' ), 10, 2 );
			add_action( 'wp_ajax_inline-save', array( $this, 'validate_quick_edit_job_expiry' ), 0 );
		}
	}

	/**
	 * Returns the slug of the first detected active page builder, or false for Gutenberg.
	 *
	 * @return string|false
	 */
	public static function get_active_page_builder() {
		$builders = array(
			'elementor'       => defined( 'ELEMENTOR_VERSION' ),
			'divi'            => defined( 'ET_BUILDER_VERSION' ),
			'beaver_builder'  => class_exists( 'FLBuilder' ),
			'wpbakery'        => defined( 'WPB_VC_VERSION' ),
			'bricks'          => defined( 'BRICKS_VERSION' ),
			'visual_composer' => defined( 'VCV_VERSION' ),
		);

		foreach ( $builders as $builder => $active ) {
			if ( $active ) {
				return $builder;
			}
		}

		return false;
	}

	/**
	 * Returns the appropriate post content for the default job listing page.
	 *
	 * Falls back to the [awsmjobs] shortcode when a third-party page builder is
	 * active, since those environments do not support Gutenberg block markup.
	 * Use the `awsm_jobs_default_listing_content` filter to override the output.
	 *
	 * @return string
	 */
	public static function get_default_listing_content() {
		$builder = self::get_active_page_builder();

		if ( $builder ) {
			$content = '<p>[awsmjobs]</p>';
		} else {
			$content = "<!-- wp:wp-job-openings/blocks -->\n<p class=\"wp-block-wp-job-openings-blocks\"></p>\n<!-- /wp:wp-job-openings/blocks -->";
		}

		/**
		 * Filters the default job listing page content inserted on plugin activation.
		 *
		 * @param string       $content The content string (shortcode or block markup).
		 * @param string|false $builder Active page builder slug, or false for Gutenberg.
		 */
		return apply_filters( 'awsm_jobs_default_listing_content', $content, $builder );
	}

	public function create_page_when_activate() {
		$default_page_id = get_option( 'awsm_jobs_default_listing_page_id' );
		if ( empty( $default_page_id ) ) {
			$user    = get_current_user_id();
			$post    = array(
				'post_author'  => $user,
				'post_name'    => 'job-openings',
				'post_status'  => 'publish',
				'post_content' => self::get_default_listing_content(),
				'post_title'   => esc_html__( 'Jobs', 'wp-job-openings' ),
				'post_type'    => 'page',
			);
			$post_id = wp_insert_post( $post );
			if ( ! empty( $post_id ) ) {
				update_option( 'awsm_jobs_default_listing_page_id', $post_id );

				if ( self::can_setup_default_elementor_page() ) {
					self::setup_default_elementor_page( $post_id );
				}
			}
		}
	}

	/**
	 * Checks whether the default job listing page can be built with Elementor.
	 *
	 * @return bool
	 */
	protected static function can_setup_default_elementor_page() {
		$can_setup = 'elementor' === self::get_active_page_builder() && class_exists( '\Elementor\Plugin' ) && version_compare( ELEMENTOR_VERSION, '3.5.0', '>=' ) && post_type_supports( 'page', 'elementor' );

		/**
		 * Filters whether the default job listing page should be built with Elementor.
		 *
		 * @param bool $can_setup Whether to build the page with Elementor.
		 */
		return apply_filters( 'awsm_jobs_setup_default_elementor_page', $can_setup );
	}

	/**
	 * Builds the default job listing page with the Elementor "Job Listings" widget.
	 * The shortcode in post content is kept as a fallback if Elementor is deactivated.
	 *
	 * @param int $post_id The page ID.
	 */
	protected static function setup_default_elementor_page( $post_id ) {
		$widget = array(
			'id'         => substr( md5( uniqid( 'awsm', true ) ), 0, 7 ),
			'elType'     => 'widget',
			'widgetType' => 'awsm-job-listings',
			'settings'   => new stdClass(),
			'elements'   => array(),
		);

		$experiments = isset( \Elementor\Plugin::$instance->experiments ) ? \Elementor\Plugin::$instance->experiments : null;
		if ( $experiments && $experiments->is_feature_active( 'container' ) ) {
			$elements = array(
				array(
					'id'       => substr( md5( uniqid( 'awsm', true ) ), 0, 7 ),
					'elType'   => 'container',
					'settings' => new stdClass(),
					'elements' => array( $widget ),
				),
			);
		} else {
			// Legacy Section > Column structure.
			$elements = array(
				array(
					'id'       => substr( md5( uniqid( 'awsm', true ) ), 0, 7 ),
					'elType'   => 'section',
					'settings' => new stdClass(),
					'elements' => array(
						array(
							'id'       => substr( md5( uniqid( 'awsm', true ) ), 0, 7 ),
							'elType'   => 'column',
							'settings' => array( '_column_size' => 100 ),
							'elements' => array( $widget ),
						),
					),
				),
			);
		}

		update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $elements ) ) );
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_template_type', 'wp-page' );
		update_post_meta( $post_id, '_elementor_version', ELEMENTOR_VERSION );
	}

	public static function add_shortcode_to_page( $page_id ) {
		$post_content  = get_post_field( 'post_content', $page_id );
		$has_block     = has_block( 'wp-job-openings/blocks', $post_content );
		$has_shortcode = has_shortcode( $post_content, 'awsmjobs' );
		if ( ! $has_block && ! $has_shortcode ) {
			$post_content .= "\n" . self::get_default_listing_content();
		}
		$page_data = array(
			'ID'           => $page_id,
			'post_content' => $post_content,
		);
		wp_update_post( $page_data );
	}

	public function awsm_jobs_shortcode( $atts ) {
		if ( ! function_exists( 'awsm_jobs_query' ) ) {
			return;
		}

		/**
		 * Filters the shortcode attributes and their defaults.
		 *
		 * @since 1.6.0
		 *
		 * @param array $pairs List of supported attributes and their defaults.
		 */
		$pairs          = apply_filters(
			'awsm_jobs_shortcode_defaults',
			array(
				'uid'        => $this->unique_listing_id,
				'filters'    => get_option( 'awsm_enable_job_filter_listing' ) !== 'enabled' ? 'no' : 'yes',
				'search'     => get_option( 'awsm_enable_job_search' ) !== 'enable' ? 'no' : 'yes',
				'listings'   => get_option( 'awsm_jobs_list_per_page' ),
				'loadmore'   => 'yes',
				'pagination' => get_option( 'awsm_jobs_pagination_type', 'modern' ),
				'specs'      => '',
				'placement'  => get_option( 'awsm_jobs_placement_type', 'top' ),
			)
		);
		$shortcode_atts = shortcode_atts( $pairs, $atts, 'awsmjobs' );

		++$this->unique_listing_id;

		ob_start();
		include self::get_template_path( 'job-openings-view.php' );
		$content = ob_get_clean();

		/**
		 * Filters the shortcode output content.
		 *
		 * @since 1.6.0
		 *
		 * @param string $content Shortcode content.
		 * @param array $shortcode_atts Combined and filtered shortcode attribute list.
		 */
		return apply_filters( 'awsm_jobs_shortcode_output_content', $content, $shortcode_atts );
	}

	public function register_widgets() {
		$widgets = array( 'recent-jobs', 'dashboard' );
		foreach ( $widgets as $widget ) {
			include_once AWSM_JOBS_PLUGIN_DIR . "/inc/widgets/class-awsm-job-openings-{$widget}-widget.php";
		}
	}

	public function awsm_quick_settings( $links ) {
		$links[] = sprintf( '<a href="%1$s">%2$s</a>', esc_url( admin_url( 'edit.php?post_type=awsm_job_openings&page=awsm-jobs-settings' ) ), esc_html__( 'Settings', 'wp-job-openings' ) );
		return $links;
	}

	public function awsm_job_custom_column_member( $columns ) {
		$columns = array(
			'cb'                    => '<input type="checkbox" />',
			'title'                 => esc_attr__( 'Job Title', 'wp-job-openings' ),
			'job_id'                => esc_attr__( 'Job ID', 'wp-job-openings' ),
			'author'                => esc_attr__( 'Author', 'default' ),
			'awsm_job_applications' => esc_attr__( 'Applications', 'wp-job-openings' ),
			'awsm_job_expiry'       => esc_attr__( 'Expiry', 'wp-job-openings' ),
			'awsm_job_post_views'   => esc_attr__( 'Views', 'wp-job-openings' ),
			'awsm_job_conversion'   => esc_attr__( 'Conversion', 'wp-job-openings' ),
		);
		return $columns;
	}

	public static function get_application_edit_link( $id ) {
		$link             = '';
		$post_type_object = get_post_type_object( 'awsm_job_application' );
		if ( ! empty( $post_type_object ) && $post_type_object->_edit_link ) {
			$link = admin_url( sprintf( $post_type_object->_edit_link . '&action=edit', $id ) );
		}
		return $link;
	}

	public static function get_all_applications( $fields = 'ids', $extra_args = array() ) {
		$defaults = array(
			'post_type'   => 'awsm_job_application',
			'numberposts' => -1,
			'orderby'     => 'date',
			'order'       => 'DESC',
			'post_status' => 'any',
			'fields'      => $fields,
		);
		$args     = wp_parse_args( $extra_args, $defaults );
		/**
		 * Filters the arguments to retrieve all applications.
		 *
		 * @since 3.3.3
		 *
		 * @param array $args Arguments to retrieve applications.
		 * @param array $extra_args Extra arguments.
		 * @param array $defaults Default arguments to retrieve applications.
		 */
		$args         = apply_filters( 'awsm_all_applications_args', $args, $extra_args, $defaults );
		$applications = get_posts( $args );
		return $applications;
	}

	public static function get_recent_applications( $number_posts = 5, $most_recent = true, $fields = 'all' ) {
		$args = array(
			'numberposts' => $number_posts,
			'post_status' => 'any',
		);
		if ( $most_recent ) {
			$args['post_status'] = 'publish';
			$args['date_query']  = array(
				array(
					'after'     => '1 day ago',
					'inclusive' => true,
				),
			);
		}
		$applications = self::get_all_applications( $fields, $args );
		return $applications;
	}

	/**
	 * Get the raw application count for a job, bypassing WP capability checks.
	 * Returns count based on what the current user can access.
	 *
	 * @param int $job_id Job post ID.
	 * @return int
	 */
	public static function get_accessible_applications_count( $job_id ) {
		global $wpdb;

		if ( ! current_user_can( 'edit_others_applications' ) ) {
			if ( ! current_user_can( 'edit_applications' ) ) {
				return 0;
			}
			// Can only access applications for their own jobs.
			if ( (int) get_post_field( 'post_author', $job_id ) !== get_current_user_id() ) {
				return 0;
			}
		}

		return (int) $wpdb->get_var(
			$wpdb->prepare(
				"SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_parent = %d AND post_type = 'awsm_job_application' AND post_status != 'trash'",
				$job_id
			)
		);
	}

	/**
	 * Get a job title for storing with an application (awsm_apply_for meta).
	 *
	 * The title is stored HTML-encoded, so it can never become live markup
	 * and still shows exactly as entered once escaped on output (esc_html()
	 * doesn't double-encode). Use get_job_title_plain_text() wherever the
	 * stored value is used as plain text, e.g. mail subjects or exports.
	 *
	 * @since 4.1.1
	 *
	 * @param int $job_id Job post ID.
	 * @return string
	 */
	public static function get_job_title_for_meta( $job_id ) {
		return esc_html( get_the_title( $job_id ) );
	}

	/**
	 * Decode a stored job title (awsm_apply_for meta) for plain-text use,
	 * such as mail subjects, PDF text or CSV exports. Never print the result
	 * into HTML without escaping it.
	 *
	 * @since 4.1.1
	 *
	 * @param string $job_title Stored job title.
	 * @return string
	 */
	public static function get_job_title_plain_text( $job_title ) {
		return html_entity_decode( (string) $job_title, ENT_QUOTES, get_bloginfo( 'charset' ) );
	}

	public static function get_applications( $job_id, $fields = 'all' ) {
		$applications = get_children(
			array(
				'post_parent' => $job_id,
				'post_type'   => 'awsm_job_application',
				'numberposts' => -1,
				'orderby'     => 'date',
				'order'       => 'DESC',
				'fields'      => $fields,
			)
		);
		return $applications;
	}

	public function awsm_job_custom_column_member_data( $column, $post_id ) {
		$application_count = self::get_accessible_applications_count( $post_id );
		$job_views         = get_post_meta( $post_id, 'awsm_views_count', true );
		$default_display   = '<span aria-hidden="true">—</span>';

		switch ( $column ) {
			case 'job_id':
					edit_post_link( esc_html( $post_id ) );
				break;

			case 'awsm_job_applications':
				$output = $default_display;
				if ( $application_count > 0 ) {
					$application_display = sprintf(
						'<a href="%1$s">%2$s</a>',
						esc_url( admin_url( 'edit.php?post_type=awsm_job_application&awsm_filter_posts=' . $post_id ) ),
						$application_count
					);

					// Apply filter to allow Pro plugin to modify the display
					$application_display = apply_filters( 'awsm_job_applications_column_display', $application_display, $post_id, $application_count );

					$output = $application_display;
				}
				echo $output; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;

			case 'awsm_job_expiry':
					$expiry_on_list   = get_post_meta( $post_id, 'awsm_set_exp_list', true );
					$job_expiry       = get_post_meta( $post_id, 'awsm_job_expiry', true );
					$display_list     = get_post_meta( $post_id, 'awsm_exp_list_display', true );
					$expiry_timestamp = ! empty( $job_expiry ) ? strtotime( $job_expiry ) : false;
					$has_valid_expiry = $expiry_on_list === 'set_listing' && false !== $expiry_timestamp;
				if ( $has_valid_expiry ) {
					printf(
						/* translators: 1: Job expiry date, 2: Job expiry time. */
						esc_html__( '%1$s at %2$s', 'wp-job-openings' ),
						esc_html( date_i18n( get_awsm_jobs_date_format( 'expiry-admin' ), $expiry_timestamp ) ),
						esc_html( date_i18n( get_awsm_jobs_time_format( 'expiry-admin' ), $expiry_timestamp ) )
					);
				} else {
					echo $default_display; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}

					echo '<input type="hidden" id="awsm_set_exp_list_' . esc_attr( $post_id ) . '" value="' . esc_attr( $expiry_on_list ) . '" >';
					echo '<input type="hidden" id="awsm_job_expiry_' . esc_attr( $post_id ) . '" value="' . esc_attr( $has_valid_expiry ? $job_expiry : '' ) . '" >';
					echo '<input type="hidden" id="awsm_exp_list_display_' . esc_attr( $post_id ) . '" value="' . esc_attr( $display_list ) . '" >';
				break;

			case 'awsm_job_post_views':
					echo ( ! empty( $job_views ) ) ? esc_html( $job_views ) : $default_display; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;

			case 'awsm_job_conversion':
					$output = $default_display;
				if ( $job_views > 0 ) {
					$conversion_rate = ( $application_count / $job_views ) * 100;
					$output          = round( $conversion_rate, 2 ) . '%';
				}
					echo $output; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;
		}
	}

	public function awsm_job_application_manage( $columns ) {
		$columns = array(
			'cb' => '<input type="checkbox" />',
		);
		if ( current_user_can( 'edit_others_applications' ) ) {
			$columns['awsm-photo'] = '';
		}
		$columns['title']           = esc_attr__( 'Applicant', 'wp-job-openings' );
		$columns['application_id']  = esc_attr__( 'ID', 'wp-job-openings' );
		$columns['applied_for']     = esc_attr__( 'Job', 'wp-job-openings' );
		$columns['submission_time'] = esc_attr__( 'Applied on', 'wp-job-openings' );
		return $columns;
	}

	public function awsm_job_application_manage_custom_data( $columns, $post_id ) {
		global $submission;
		$job_id   = get_post_meta( $post_id, 'awsm_job_id', true );
		$job_name = get_post_meta( $post_id, 'awsm_apply_for', true );
		switch ( $columns ) {
			case 'awsm-photo':
				$applicant_email = esc_attr( get_post_meta( $post_id, 'awsm_applicant_email', true ) );
				$avatar          = apply_filters( 'awsm_applicant_photo', get_avatar( $applicant_email, 36 ) );
				echo $avatar; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;
			case 'application_id':
				if ( current_user_can( 'edit_others_applications' ) ) {
					edit_post_link( esc_html( $post_id ) );
				} else {
					echo esc_html( $post_id );
				}
				break;

			case 'applied_for':
				if ( current_user_can( 'edit_post', $post_id ) ) {
					$job_link = get_edit_post_link( $job_id );
					if ( empty( $job_link ) ) {
						echo esc_html( $job_name );
					} else {
						printf( '<a href="%2$s" title="%3$s">%1$s</a>', esc_html( $job_name ), esc_url( get_edit_post_link( $job_id ) ), esc_attr( __( 'View Job: ', 'wp-job-openings' ) . $job_name ) );
					}
				} else {
					echo esc_html( $job_name );
				}
				break;

			case 'submission_time':
				$submission = human_time_diff( get_the_time( 'U' ), current_time( 'timestamp' ) ) . ' ' . __( 'ago', 'wp-job-openings' );
				echo esc_html( $submission );
				break;
		}
	}

	public function awsm_custom_expired_status() {
		register_post_status(
			'expired',
			array(
				'label'                     => esc_attr__( 'Expired', 'wp-job-openings' ),
				'public'                    => true,
				'protected'                 => true,
				'exclude_from_search'       => true,
				'show_in_admin_all_list'    => true,
				'show_in_admin_status_list' => true,
				/* translators: %s: posts count with expired status */
				'label_count'               => _n_noop( 'Expired <span class="count">(%s)</span>', 'Expired <span class="count">(%s)</span>', 'wp-job-openings' ),
			)
		);
	}

	public function job_submit_meta_box_custom_status() {
		global $post_type;
		if ( $post_type !== 'awsm_job_openings' ) {
			return;
		}

		$status = array(
			'publish' => __( 'Published', 'default' ),
			'expired' => __( 'Expired', 'wp-job-openings' ),
			'future'  => __( 'Scheduled', 'default' ),
			'pending' => __( 'Pending Review', 'default' ),
			'draft'   => __( 'Draft', 'default' ),
		);
		/**
		 * Filters the status array for submit meta box for job openings.
		 *
		 * @since 2.1.0
		 *
		 * @param array $status Job status array.
		 */
		$status = apply_filters( 'awsm_job_post_status', $status );

		global $post;
		if ( $post->post_status === 'future' ) {
			unset( $status['publish'], $status['expired'] );
		} else {
			unset( $status['future'] );
		}
		$options        = '';
		$display_status = '';
		foreach ( $status as $name => $label ) {
			$selected = selected( $post->post_status, $name, false );
			if ( ! empty( $selected ) ) {
				$display_status = $label;
			}
			$options .= sprintf( '<option value="%2$s"%3$s>%1$s</option>', esc_html( $label ), esc_attr( $name ), $selected );
		}
		?>
			<script>
				jQuery(document).ready(function($) {
					<?php if ( ! empty( $display_status ) ) : ?>
						$('#post-status-display').text('<?php echo esc_html( $display_status ); ?>');
					<?php endif; ?>

					$('#post_status').html('<?php echo wp_slash( $options ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>');
				});
			</script>
		<?php
	}

	public function awsm_openings_cron_job() {
		if ( ! wp_next_scheduled( 'awsm_check_for_expired_jobs' ) ) {
			wp_schedule_event( time(), 'hourly', 'awsm_check_for_expired_jobs' );
		}
		// Email digest.
		$email_digest = get_option( 'awsm_jobs_email_digest', 'enable' );
		if ( $email_digest === 'enable' && ! wp_next_scheduled( 'awsm_jobs_email_digest' ) ) {
			wp_schedule_event( time() + DAY_IN_SECONDS, 'daily', 'awsm_jobs_email_digest' );
		}
	}

	public function clear_cron_jobs() {
		wp_clear_scheduled_hook( 'awsm_check_for_expired_jobs' );
		wp_clear_scheduled_hook( 'awsm_jobs_email_digest' );
	}

	public function check_date_and_change_status() {
		$current_date  = gmdate( 'Y-m-d H:i:s' );
		$selected_zone = get_option( 'awsm_jobs_timezone' );
		if ( is_array( $selected_zone ) && isset( $selected_zone['gmt_offset'] ) && isset( $selected_zone['timezone_string'] ) ) {
			$timezone = self::get_timezone_string( $selected_zone );
			if ( $timezone !== 'UTC' ) {
				$date_timezone = new DateTimeZone( $timezone );
				$datetime      = new DateTime( 'now', $date_timezone );
				$current_date  = $datetime->format( 'Y-m-d H:i:s' );
			}
		}

		$args = array(
			'post_type'      => 'awsm_job_openings',
			'post_status'    => array( 'publish', 'private' ),
			'posts_per_page' => -1,
			'meta_query'     => array(
				array(
					'key'   => 'awsm_set_exp_list',
					'value' => 'set_listing',
				),
				array(
					'key'     => 'awsm_job_expiry',
					'value'   => $current_date,
					'type'    => 'DATETIME',
					'compare' => '<',
				),
			),
		);
		/**
		 * Filters the arguments for the jobs query for automatic expiration.
		 *
		 * @since 2.3.0
		 *
		 * @param array $args arguments.
		 */
		$args = apply_filters( 'awsm_check_for_expired_jobs_query_args', $args );

		$query = new WP_Query( $args );
		while ( $query->have_posts() ) {
			$query->the_post();
			// still doing some usual checking even if meta query is used!
			$expiry_on_list = get_post_meta( get_the_ID(), 'awsm_set_exp_list', true );
			if ( $expiry_on_list === 'set_listing' ) {
				$jobs                = array();
				$jobs['ID']          = get_the_ID();
				$jobs['post_status'] = 'expired';
				wp_update_post( $jobs );
			}
		}
		wp_reset_postdata();
	}

	public static function get_timezone_string( $selected_zone ) {
		$timezone_string = 'UTC';
		if ( ! empty( $selected_zone['timezone_string'] ) ) {
			$timezone_string = $selected_zone['timezone_string'];
		} elseif ( ! empty( $selected_zone['gmt_offset'] ) && $selected_zone['gmt_offset'] !== 0 ) {
			$offset          = (float) $selected_zone['gmt_offset'];
			$hours           = (int) $offset;
			$minutes         = ( $offset - $hours );
			$sign            = ( $offset < 0 ) ? '-' : '+';
			$abs_hour        = abs( $hours );
			$abs_mins        = abs( $minutes * 60 );
			$timezone_string = sprintf( '%s%02d:%02d', $sign, $abs_hour, $abs_mins );
		}

		return $timezone_string;
	}

	/**
	 * @since 4.1.1
	 *
	 * @return int
	 */
	public static function get_jobs_timezone_offset() {
		$selected_zone = get_option( 'awsm_jobs_timezone' );
		$timezone      = is_array( $selected_zone ) ? self::get_timezone_string( $selected_zone ) : 'UTC';
		try {
			$date_timezone = new DateTimeZone( $timezone );
		} catch ( Exception $e ) {
			return 0;
		}
		return $date_timezone->getOffset( new DateTime( 'now', $date_timezone ) );
	}

	/**
	 * Get the real Unix timestamp of a job expiry value.
	 *
	 * Expiry values are stored as wall-clock "Y-m-d H:i:s" in the HireZoot
	 * timezone setting (the one check_date_and_change_status() compares
	 * against), so they must not go through strtotime(), which would read
	 * them as UTC. Use this for comparing against time(); keep strtotime()
	 * for date_i18n() display.
	 *
	 * @since 4.1.1
	 *
	 * @param string $expiry Expiry value.
	 * @return int|false
	 */
	public static function get_job_expiry_timestamp( $expiry ) {
		if ( empty( $expiry ) || ! is_string( $expiry ) ) {
			return false;
		}
		$selected_zone = get_option( 'awsm_jobs_timezone' );
		$timezone      = is_array( $selected_zone ) ? self::get_timezone_string( $selected_zone ) : 'UTC';
		try {
			$datetime = new DateTime( $expiry, new DateTimeZone( $timezone ) );
		} catch ( Exception $e ) {
			return false;
		}
		return $datetime->getTimestamp();
	}

	/**
	 * @since 4.1.1
	 *
	 * @param string $expiry Expiry value.
	 * @return bool
	 */
	public static function is_valid_job_expiry( $expiry ) {
		if ( ! preg_match( '/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/', $expiry, $matches ) ) {
			return false;
		}
		if ( ! checkdate( (int) $matches[2], (int) $matches[3], (int) $matches[1] ) ) {
			return false;
		}
		$hour   = isset( $matches[4] ) ? (int) $matches[4] : 0;
		$minute = isset( $matches[5] ) ? (int) $matches[5] : 0;
		$second = isset( $matches[6] ) ? (int) $matches[6] : 0;
		return $hour < 24 && $minute < 60 && $second < 60;
	}

	/**
	 *
	 * @since 4.1.1
	 */
	public function validate_quick_edit_job_expiry() {
		$post_id = isset( $_POST['post_ID'] ) ? absint( $_POST['post_ID'] ) : 0;
		if ( ! $post_id || get_post_type( $post_id ) !== 'awsm_job_openings' ) {
			return;
		}
		if ( ! isset( $_POST['_inline_edit'] ) || ! wp_verify_nonce( sanitize_key( $_POST['_inline_edit'] ), 'inlineeditnonce' ) ) {
			return;
		}
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		$expiry_on_list = isset( $_POST['awsm_set_exp_list'] ) ? sanitize_text_field( wp_unslash( $_POST['awsm_set_exp_list'] ) ) : '';
		if ( $expiry_on_list !== 'set_listing' ) {
			return;
		}

		$expiry  = isset( $_POST['awsm_job_expiry'] ) ? sanitize_text_field( wp_unslash( $_POST['awsm_job_expiry'] ) ) : '';
		$message = '';
		if ( $expiry === '' ) {
			$message = __( 'Please enter the expiry date and time.', 'wp-job-openings' );
		} elseif ( ! self::is_valid_job_expiry( $expiry ) ) {
			$message = __( 'Please enter a valid expiry date and time.', 'wp-job-openings' );
		}
		if ( $message !== '' ) {
			wp_die( esc_html( $message ), '', array( 'response' => 200 ) );
		}
	}

	public function send_email_digest() {
		$to              = get_option( 'awsm_hr_email_address' );
		$enable_digest   = get_option( 'awsm_jobs_email_digest' );
		$current_user_id = get_current_user_id();
		$locale          = get_user_locale( $current_user_id );

		self::set_current_language( $locale );

		if ( $enable_digest === 'enable' ) {
			if ( ! class_exists( 'AWSM_Job_Openings_Settings' ) ) {
				require_once AWSM_JOBS_PLUGIN_DIR . '/admin/class-awsm-job-openings-settings.php';
			}
			$default_from_email = AWSM_Job_Openings_Settings::awsm_from_email();
			if ( ! empty( $to ) ) {
				$applications = self::get_recent_applications( 3 );
				if ( ! empty( $applications ) ) {
					$company_name = get_option( 'awsm_job_company_name', '' );
					$from         = ( ! empty( $company_name ) ) ? $company_name : get_option( 'blogname' );
					$admin_email  = get_option( 'admin_email' );
					$from_email   = get_option( 'awsm_jobs_admin_from_email_notification', $default_from_email );

					// The whole rendered template is passed through replace_mail_tags() below, so a tag typed
					// into a user-supplied field (e.g. '{admin-email}' as the applicant name) would be expanded.
					// Neutralize braces in the applicant name up front; this also covers theme-overridden templates.
					$applications = array_map(
						function ( $application ) {
							$application             = clone $application;
							$application->post_title = self::esc_mail_tag_braces( $application->post_title );
							return $application;
						},
						$applications
					);

					ob_start();
					include self::get_template_path( 'email-digest.php', 'mail' );
					$mail_content = ob_get_clean();

					/**
					 * Filters the daily email digest template content.
					 *
					 * @since 2.0.0
					 *
					 * @param string $mail_content Mail template content.
					 */
					$mail_content = apply_filters( 'awsm_jobs_email_digest_template_content', $mail_content );

					if ( ! empty( $mail_content ) ) {
						$tags         = self::get_mail_generic_template_tags(
							array(
								'admin_email'        => $admin_email,
								'hr_email'           => $to,
								'company_name'       => $company_name,
								'default_from_email' => $default_from_email,
							)
						);
						$from_email   = self::replace_mail_tags( $from_email, $tags );
						$mail_content = self::replace_mail_tags( $mail_content, $tags );
						/**
						 * Filters the daily email digest headers.
						 *
						 * @since 2.0.0
						 *
						 * @param array $headers Additional headers
						 */
						$headers = apply_filters(
							'awsm_jobs_email_digest_mail_headers',
							array(
								'content_type' => 'Content-Type: text/html; charset=UTF-8',
								'from'         => sprintf( 'From: %1$s <%2$s>', $from, $from_email ),
							)
						);

						/**
						 * Filters the daily email digest subject.
						 *
						 * @since 2.0.0
						 *
						 * @param string $subject Email subject.
						 */
						$subject = apply_filters( 'awsm_jobs_email_digest_subject', esc_html__( 'Email Digest - HireZoot', 'wp-job-openings' ) );

						add_filter( 'wp_mail_content_type', 'awsm_jobs_mail_content_type' );
						wp_mail( $to, $subject, $mail_content, array_values( $headers ) );
						remove_filter( 'wp_mail_content_type', 'awsm_jobs_mail_content_type' );
					}
				}
			}
		}
	}

	/**
	 * Replace mail template tags in a single pass.
	 *
	 * Unlike str_replace() with arrays, strtr() never re-scans the values it inserts, so a tag
	 * typed into a field (for example, '{hr-email}' as the applicant name) is not expanded.
	 *
	 * @since 4.2.2
	 *
	 * @param string $text Text containing the mail template tags.
	 * @param array  $tags Mail template tags, as tag => value.
	 * @return string
	 */
	public static function replace_mail_tags( $text, $tags ) {
		return strtr( (string) $text, (array) $tags );
	}

	/**
	 * Encode the curly braces in a value so it can't be matched as a mail template tag.
	 *
	 * Use for user-supplied values printed into mail content that is later passed through
	 * replace_mail_tags() as a whole (e.g. the email digest). The numeric entities render
	 * as '{' and '}' in HTML mail, and esc_html() does not double-encode them.
	 *
	 * @since 4.2.2
	 *
	 * @param string $text Text to encode.
	 * @return string
	 */
	public static function esc_mail_tag_braces( $text ) {
		return str_replace( array( '{', '}' ), array( '&#123;', '&#125;' ), (string) $text );
	}

	/**
	 * Escape a value for HTML mail content and prevent it from being expanded as a mail template tag.
	 *
	 * @since 4.2.2
	 *
	 * @param string $text Text to escape.
	 * @return string
	 */
	public static function esc_mail_tag_html( $text ) {
		return self::esc_mail_tag_braces( esc_html( $text ) );
	}

	public static function get_mail_generic_template_tags( $options = array() ) {
		$company_name       = isset( $options['company_name'] ) ? $options['company_name'] : get_option( 'awsm_job_company_name' );
		$admin_email        = isset( $options['admin_email'] ) ? $options['admin_email'] : get_option( 'admin_email' );
		$hr_email           = isset( $options['hr_email'] ) ? $options['hr_email'] : get_option( 'awsm_hr_email_address', '' );
		$default_from_email = isset( $options['default_from_email'] ) ? $options['default_from_email'] : get_option( 'awsm_jobs_from_email_notification', '' );

		$tags = array(
			'{site-title}'         => esc_html( get_bloginfo( 'name' ) ),
			'{site-tagline}'       => esc_html( get_bloginfo( 'description' ) ),
			'{site-url}'           => esc_url( site_url( '/' ) ),
			'{company}'            => esc_html( $company_name ),
			'{admin-email}'        => esc_html( $admin_email ),
			'{hr-email}'           => esc_html( $hr_email ),
			'{default-from-email}' => $default_from_email,
		);

		/**
		 * Filters the mail generic template tags.
		 *
		 * @since 2.0.0
		 *
		 * @param array $tags Mail template tags.
		 * @param array $options Settings values.
		 */
		return apply_filters( 'awsm_jobs_mail_generic_template_tags', $tags, $options );
	}

	public static function get_overview_data() {
		global $wpdb;

		$jobs_count = (array) wp_count_posts( 'awsm_job_openings' );
		unset( $jobs_count['auto-draft'] );
		$total_jobs = array_sum( $jobs_count );

		// Build application counts respecting user capabilities.
		// When no user is logged in (e.g. cron/email digest), use full counts.
		if ( 0 === get_current_user_id() || current_user_can( 'edit_others_applications' ) ) {
			$applications_count = (array) wp_count_posts( 'awsm_job_application' );
			unset( $applications_count['auto-draft'] );
			$total_applications   = array_sum( $applications_count );
			$trashed_applications = isset( $applications_count['trash'] ) ? $applications_count['trash'] : 0;
			$published_apps       = isset( $applications_count['publish'] ) ? $applications_count['publish'] : 0;
		} elseif ( current_user_can( 'edit_applications' ) ) {
			// Limit to applications for jobs owned by the current user.
			$user_id              = get_current_user_id();
			$total_applications   = (int) $wpdb->get_var(
				$wpdb->prepare(
					"SELECT COUNT(a.ID) FROM {$wpdb->posts} a INNER JOIN {$wpdb->posts} j ON a.post_parent = j.ID WHERE a.post_type = 'awsm_job_application' AND a.post_status != 'auto-draft' AND j.post_type = 'awsm_job_openings' AND j.post_author = %d",
					$user_id
				)
			);
			$trashed_applications = (int) $wpdb->get_var(
				$wpdb->prepare(
					"SELECT COUNT(a.ID) FROM {$wpdb->posts} a INNER JOIN {$wpdb->posts} j ON a.post_parent = j.ID WHERE a.post_type = 'awsm_job_application' AND a.post_status = 'trash' AND j.post_type = 'awsm_job_openings' AND j.post_author = %d",
					$user_id
				)
			);
			$published_apps       = (int) $wpdb->get_var(
				$wpdb->prepare(
					"SELECT COUNT(a.ID) FROM {$wpdb->posts} a INNER JOIN {$wpdb->posts} j ON a.post_parent = j.ID WHERE a.post_type = 'awsm_job_application' AND a.post_status = 'publish' AND j.post_type = 'awsm_job_openings' AND j.post_author = %d",
					$user_id
				)
			);
		} else {
			$total_applications   = 0;
			$trashed_applications = 0;
			$published_apps       = 0;
		}

		$active_applications    = $total_applications - $trashed_applications;
		$new_applications_count = AWSM_Job_Openings_Core::get_unviewed_applications_count();

		$active_jobs_args = array(
			'post_type'      => 'awsm_job_openings',
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'fields'         => 'ids',
		);
		/**
		 * Filters the query args used to count active (valid) jobs.
		 * Addons can add meta_query conditions here to exclude filled, excluded, etc.
		 *
		 * @since 3.4.0
		 *
		 * @param array $active_jobs_args WP_Query args.
		 */
		$active_jobs_args = apply_filters( 'awsm_jobs_active_count_query_args', $active_jobs_args );
		$active_job_ids   = get_posts( $active_jobs_args );
		/**
		 * Filters the active job IDs after the initial query.
		 * Addons can remove IDs here for conditions that require PHP-level checks (e.g. application limit).
		 *
		 * @since 3.4.0
		 *
		 * @param int[] $active_job_ids Array of job post IDs.
		 */
		$active_job_ids = apply_filters( 'awsm_jobs_active_count_ids', $active_job_ids );

		$data = array(
			'active_jobs'         => count( $active_job_ids ),
			'total_jobs'          => $total_jobs,
			'new_applications'    => $published_apps,
			'total_applications'  => $total_applications,
			'active_applications' => $active_applications,
			'unread_applications' => $new_applications_count,
		);
		/**
		 * Filters the overview data.
		 *
		 * @since 3.3.3
		 *
		 * @param array $data Overview data.
		 */
		return apply_filters( 'awsm_jobs_overview_data', $data );
	}

	public function modified_post_status_filter( $views ) {
		if ( isset( $views['publish'] ) ) {
			$views['publish'] = str_replace( esc_html__( 'Published', 'wp-job-openings' ), esc_html__( 'Current Openings', 'wp-job-openings' ), $views['publish'] );
		}
		if ( isset( $views['expired'] ) ) {
			$views['expired'] = str_replace( esc_html__( 'Expired', 'wp-job-openings' ), esc_html__( 'Inactive', 'wp-job-openings' ), $views['expired'] );
		}
		return $views;
	}

	public function awsm_admin_filtering_posts() {
		global $typenow;
		// Read-only admin list-table filter UI (mirrors WP core's own GET-based list filters);
		// no state mutation, so no nonce is needed here.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		if ( $typenow === 'awsm_job_application' ) {
			$jobs_post_filter = '';
			if ( isset( $_GET['awsm_filter_posts'] ) ) {
				$jobs_post_filter = intval( $_GET['awsm_filter_posts'] );
			}
			$date_range_from = ( isset( $_GET['awsm_filter_by_date_from'] ) && $_GET['awsm_filter_by_date_from'] ) ? sanitize_text_field( wp_unslash( $_GET['awsm_filter_by_date_from'] ) ) : '';
			$date_range_to   = ( isset( $_GET['awsm_filter_by_date_to'] ) && $_GET['awsm_filter_by_date_to'] ) ? sanitize_text_field( wp_unslash( $_GET['awsm_filter_by_date_to'] ) ) : '';

			$custom_posts = array(
				'posts_per_page'   => -1,
				'post_type'        => 'awsm_job_openings',
				'post_status'      => array( 'publish', 'expired' ),
				'suppress_filters' => false,
			);
			$job_posts    = get_posts( $custom_posts );

			echo "<select name='awsm_filter_posts'>";
				echo "<option value=''>" . esc_html__( 'All Jobs', 'wp-job-openings' ) . '</option>';
			foreach ( $job_posts as $jobs ) {
				$selected   = '';
				$post_id    = $jobs->ID;
				$post_title = $jobs->post_title;
				if ( $jobs_post_filter === $post_id ) {
					$selected = ' selected';
				}
				printf( '<option value="%1$d"%3$s>%2$s</option>', intval( $post_id ), esc_html( $post_title ), esc_attr( $selected ) );
			}
			echo '</select>';

			echo '<input type="text" class="awsm-application-date-filter" id="awsm_application_date_filter_from" name="awsm_filter_by_date_from" placeholder="' . esc_attr__( 'Date From', 'wp-job-openings' ) . '" value="' . esc_attr( $date_range_from ) . '" />';
			echo '<input type="text" class="awsm-application-date-filter" id="awsm_application_date_filter_to" name="awsm_filter_by_date_to" placeholder="' . esc_attr__( 'Date To', 'wp-job-openings' ) . '" value="' . esc_attr( $date_range_to ) . '" />';

			$pro_spec_filter   = isset( $_GET['awsm_job_admin_filter'] ) ? array_filter( (array) $_GET['awsm_job_admin_filter'] ) : array();
			$pro_filled_filter = isset( $_GET['awsm_filled_jobs_filter'] ) ? sanitize_text_field( wp_unslash( $_GET['awsm_filled_jobs_filter'] ) ) : '';
			$has_filters       = ! empty( $jobs_post_filter ) || ! empty( $date_range_from ) || ! empty( $date_range_to ) || ! empty( $pro_spec_filter ) || ! empty( $pro_filled_filter );
			if ( $has_filters ) {
				echo '<a href="' . esc_url( admin_url( 'edit.php?post_type=awsm_job_application' ) ) . '" id="awsm-clear-filters" class="button awsm-clr-flt-btn">' . esc_html__( 'Clear Filter', 'wp-job-openings' ) . '</a>';
			}
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
	}

	public function awsm_admin_filter_posts( $query ) {
		global $pagenow;
		// Read-only admin list-table query filtering driven by the GET-based filter UI above;
		// no state mutation, so no nonce is needed here.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		$type = 'awsm_job_application';
		if ( isset( $_GET['post_type'] ) ) {
			$type = sanitize_text_field( wp_unslash( $_GET['post_type'] ) );
		}
		if ( $type === 'awsm_job_application' && is_admin() && $pagenow === 'edit.php' && isset( $_GET['awsm_filter_posts'] ) && $query->is_main_query() ) {
			$meta_value = intval( $_GET['awsm_filter_posts'] );
			if ( $meta_value ) {
				$query->query_vars['meta_key']   = 'awsm_job_id';
				$query->query_vars['meta_value'] = $meta_value;
			}
		}

		$date_from = ( isset( $_GET['awsm_filter_by_date_from'] ) && ! empty( $_GET['awsm_filter_by_date_from'] ) ) ? sanitize_text_field( wp_unslash( $_GET['awsm_filter_by_date_from'] ) ) : '';
		$date_to   = ( isset( $_GET['awsm_filter_by_date_to'] ) && ! empty( $_GET['awsm_filter_by_date_to'] ) ) ? sanitize_text_field( wp_unslash( $_GET['awsm_filter_by_date_to'] ) ) : '';

		if ( $type === 'awsm_job_application' && is_admin() && $pagenow === 'edit.php' && $query->is_main_query() && ( ! empty( $date_from ) || ! empty( $date_to ) ) ) {
			$date_query = array( 'inclusive' => true );

			if ( ! empty( $date_from ) ) {
				$date_query['after'] = $date_from;
			}
			if ( ! empty( $date_to ) ) {
				$date_query['before'] = $date_to;
			}

			$query->query_vars['date_query'] = array( $date_query );
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
	}

	public function awsm_job_month_dropdown( $months, $post_type ) {
		if ( $post_type === 'awsm_job_openings' || $post_type === 'awsm_job_application' ) {
			$months = array();
		}
		return $months;
	}

	public function awsm_wp_head() {
		global $post;
		if ( is_singular( 'awsm_job_openings' ) ) {
			// block search engine robots to expired jobs
			if ( ! function_exists( 'wp_robots_no_robots' ) && $post->post_status === 'expired' && get_option( 'awsm_jobs_expired_jobs_block_search' ) === 'block_expired' ) {
				wp_no_robots(); // phpcs:ignore WordPress.WP.DeprecatedFunctions.wp_no_robotsFound
			}
		}
	}

	public function no_robots( $robots ) {
		if ( is_singular( 'awsm_job_openings' ) ) {
			global $post;
			if ( isset( $post ) && $post->post_status === 'expired' && get_option( 'awsm_jobs_expired_jobs_block_search' ) === 'block_expired' ) {
				$robots['noindex']  = true;
				$robots['nofollow'] = true;
			}
		}
		return $robots;
	}

	public function job_views_handler() {
		if ( ! isset( $_POST['awsm_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['awsm_nonce'] ), 'awsm_view_count_nonce' ) ) {
			wp_die();
		}
		if ( isset( $_POST['awsm_job_id'] ) ) {
			$post_id = intval( $_POST['awsm_job_id'] );
			if ( $post_id && get_post_type( $post_id ) === 'awsm_job_openings' ) {
				$count           = 1;
				$post_view_count = get_post_meta( $post_id, 'awsm_views_count', true );
				if ( ! empty( $post_view_count ) ) {
					$count = $post_view_count + 1;
				}
				update_post_meta( $post_id, 'awsm_views_count', $count );
			}
		}
		wp_die();
	}

	public function no_script_msg() {
		?>
		<noscript>
			<div class="notice notice-error">
				<p><?php esc_html_e( 'JavaScript is required! Please enable it in your browser.', 'wp-job-openings' ); ?></p>
			</div>
		</noscript>
		<?php
	}

	public function awsm_job_plugin_notices() {
		$this->plugin_rating_notice_handler();
		$this->awsm_job_version_compatibility_notices();
		$this->docs_viewer_admin_notices();
	}
	public static function plugin_rating_notice( $rating_url, $rating_env, $context = 'job' ) {
		if ( ! self::$rating_notice_active ) :
			$posts_count = get_option( "awsm_plugin_rating_{$context}_count" );
			$rate_later  = get_transient( "_awsm_{$context}_ctx_plugin_rate_later" );

			if ( is_array( $posts_count ) && $posts_count['active'] && $rate_later !== 'later' ) :
				if ( ! wp_script_is( 'awsm-job-admin' ) ) {
					wp_enqueue_script( 'awsm-job-admin' );
				}

				self::$rating_notice_active = true;
				/* translators: %1$s: opening html tag, %2$s: closing html tag, %3$s: Jobs count, %4$s: Plugin rating site */
				$notice = esc_html__( 'That\'s awesome! You have just published %3$sth job posting on your website using %1$sHireZoot%2$s. Could you please do us a BIG favor and give it a %1$s5-star%2$s rating on %4$s? Just to help us spread the word and boost our motivation.', 'wp-job-openings' );
				if ( $context === 'application' ) {
					/* translators: %1$s: opening html tag, %2$s: closing html tag, %3$s: Applications count, %4$s: Plugin rating site */
					$notice = esc_html__( 'You have received over %1$s%3$s%2$s job applications through %1$sHireZoot%2$s. That\'s awesome! May we ask you to give it a %1$s5-Star%2$s rating on %4$s. It will help us spread the word and boost our motivation.', 'wp-job-openings' );
				}
				?>
				<div class='awsm-job-plugin-rating-wrapper notice notice-info notice'>
					<?php printf( '<p>' . $notice . '</p>', '<strong>', '</strong>', esc_html( $posts_count['current'] ), esc_html( $rating_env ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<p>
						<a class="button button-primary" href='<?php echo esc_url( $rating_url ); ?>' target="_blank"><?php echo esc_html__( 'Ok, you deserve it', 'wp-job-openings' ); ?></a>
						<a class="awsm-job-plugin-rating-action button button-secondary" href='#' data-status="done" data-context="<?php echo esc_attr( $context ); ?>"><?php echo esc_html__( 'I already did', 'wp-job-openings' ); ?></a>
						<a class="awsm-job-plugin-rating-action button button-secondary" href='#' data-status="later" data-context="<?php echo esc_attr( $context ); ?>"><?php echo esc_html__( 'Maybe later', 'wp-job-openings' ); ?></a>
					</p>
				</div>
				<?php
			endif;
		endif;
	}

	public function plugin_rating_notice_handler() {
		$rating_env = apply_filters( 'awsm_jobs_plugin_rating_env', 'WordPress' );
		$rating_url = apply_filters( 'awsm_jobs_plugin_rating_url', 'https://wordpress.org/support/plugin/wp-job-openings/reviews/' );

		$rated = intval( get_option( 'awsm_jobs_plugin_rating' ) );
		if ( $rated !== 1 ) {
			// Job Context.
			self::plugin_rating_notice( $rating_url, $rating_env );

			// Application context.
			self::plugin_rating_notice( $rating_url, $rating_env, 'application' );
		}
	}

	public function enable_plugin_rating( $posts_count, $context = 'job' ) {
		if ( $posts_count >= 10 ) {
			$ctx_count = get_option( "awsm_plugin_rating_{$context}_count" );
			if ( empty( $ctx_count ) || ! is_array( $ctx_count ) ) {
				$count_details = array(
					'active'   => true,
					'current'  => $posts_count,
					'previous' => $posts_count,
				);
				update_option( "awsm_plugin_rating_{$context}_count", $count_details );
			} else {
				$ctx_count['current'] = $posts_count;
				$rate_later           = get_transient( "_awsm_{$context}_ctx_plugin_rate_later" );
				if ( $rate_later !== 'later' ) {
					$prev_count = intval( $ctx_count['previous'] );
					if ( ( $posts_count - $prev_count ) >= 25 || $posts_count < $prev_count ) {
						$ctx_count['active']   = true;
						$ctx_count['previous'] = $posts_count;
					}
				} else {
					$ctx_count['active'] = false;
				}
				update_option( "awsm_plugin_rating_{$context}_count", $ctx_count );
			}
		}
	}

	public function plugin_rating_check() {
		$rated_status = intval( get_option( 'awsm_jobs_plugin_rating' ) );
		if ( $rated_status !== 1 ) {
			$count_details      = wp_count_posts( 'awsm_job_application' );
			$applications_count = $count_details->publish;
			$other_status       = array( 'progress', 'shortlist', 'reject', 'select' );
			foreach ( $other_status as $status ) {
				$applications_count += isset( $count_details->$status ) ? $count_details->$status : 0;
			}
			$this->enable_plugin_rating( $applications_count, 'application' );
		}
	}

	public function plugin_rating() {
		$response = array(
			'code'   => 'error',
			'errors' => array(),
		);

		if ( ! isset( $_POST['nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['nonce'] ), 'awsm-admin-nonce' ) ) {
			$response['errors'][] = esc_html__( 'Invalid request!', 'wp-job-openings' );
		}

		$contexts = array( 'job', 'application' );
		$context  = isset( $_POST['context'] ) ? sanitize_text_field( $_POST['context'] ) : '';
		if ( empty( $context ) || ! in_array( $context, $contexts ) ) {
			$response['errors'][] = esc_html__( 'Invalid context!', 'wp-job-openings' );
		}

		if ( count( $response['errors'] ) === 0 ) {
			if ( isset( $_POST['status'] ) && $_POST['status'] === 'done' ) {
				update_option( 'awsm_jobs_plugin_rating', 1 );
			} else {
				set_transient( "_awsm_{$context}_ctx_plugin_rate_later", 'later', WEEK_IN_SECONDS );
				$ctx_count = get_option( "awsm_plugin_rating_{$context}_count" );
				if ( is_array( $ctx_count ) ) {
					$ctx_count['active'] = false;
					update_option( "awsm_plugin_rating_{$context}_count", $ctx_count );
				}
			}
			$response['code'] = 'success';
		}
		wp_send_json( $response );
	}

	public function register_scripts() {
		wp_register_style( 'awsm-jobs-general', AWSM_JOBS_PLUGIN_URL . '/assets/css/general.min.css', array(), AWSM_JOBS_PLUGIN_VERSION, 'all' );
	}

	public function awsm_enqueue_scripts() {
		wp_enqueue_style( 'awsm-jobs-general' );
		wp_enqueue_style( 'awsm-jobs-style', AWSM_JOBS_PLUGIN_URL . '/assets/css/style.min.css', array( 'awsm-jobs-general' ), AWSM_JOBS_PLUGIN_VERSION, 'all' );

		$is_recaptcha_set = $this->awsm_form->is_recaptcha_set();
		$is_captcha_set   = $this->awsm_form->is_captcha_set();
		if ( is_singular( 'awsm_job_openings' ) ) {
			if ( awsm_jobs_is_new_captcha_enabled() && $is_captcha_set ) {
				$this->awsm_form->enqueue_captcha_scripts();
			} elseif ( $is_recaptcha_set ) {
				wp_enqueue_script( 'g-recaptcha', 'https://www.google.com/recaptcha/api.js', array(), '2.0', false );
			}
		}

		wp_enqueue_script( 'awsm-job-scripts', AWSM_JOBS_PLUGIN_URL . '/assets/js/script.min.js', array( 'jquery' ), AWSM_JOBS_PLUGIN_VERSION, true );

		// Read-only reflection of the current search term into the localized script data; no state
		// mutation, so no nonce is needed here.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		$enable_search = get_option( 'awsm_enable_job_search' ) === 'enable' && isset( $_GET['jq'] );

		global $post;

		$localized_script_data = array(
			'ajaxurl'            => admin_url( 'admin-ajax.php' ),
			'is_tax_archive'     => is_tax(),
			'is_search'          => $enable_search ? sanitize_text_field( wp_unslash( $_GET['jq'] ) ) : '',
			'job_id'             => is_singular( 'awsm_job_openings' ) ? $post->ID : 0,
			'wp_max_upload_size' => ( wp_max_upload_size() ) ? ( wp_max_upload_size() ) : 0,
			'deep_linking'       => array(
				'search'     => true,
				'spec'       => true,
				'pagination' => true,
			),
			'i18n'               => array(
				'loading_text'   => esc_html__( 'Loading...', 'wp-job-openings' ),
				'form_error_msg' => array(
					'general'         => esc_html__( 'Error in submitting your application. Please try again later!', 'wp-job-openings' ),
					'file_validation' => esc_html__( 'The file you have selected is too large.', 'wp-job-openings' ),
					'captcha_failed'  => esc_html__( 'reCAPTCHA failed to load. Please check your configuration.' ),
				),
			),
			'vendors'            => array(
				'selectric'         => true,
				'jquery_validation' => true,
			),
			'is_homepage'        => ( is_front_page() || is_home() ),
			'block_nonce'        => wp_create_nonce( 'awsm_block_ajax' ),
			'view_count_nonce'   => wp_create_nonce( 'awsm_view_count_nonce' ),
		);
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
		/**
		 * Filters the public script localized data.
		 *
		 * @since 2.3.0
		 *
		 * @param array $localized_script_data Localized data array.
		 */
		$localized_script_data = apply_filters( 'awsm_jobs_localized_script_data', $localized_script_data );
		wp_localize_script( 'awsm-job-scripts', 'awsmJobsPublic', $localized_script_data );
	}

	public function awsm_admin_enqueue_scripts() {
		$is_job_page = false;
		$screen      = get_current_screen();
		$script_deps = array( 'jquery', 'jquery-ui-datepicker', 'jquery-ui-sortable', 'wp-color-picker', 'wp-util', 'inline-edit-post' );
		if ( ! empty( $screen ) ) {
			$post_type = $screen->post_type;
			if ( ( $post_type === 'awsm_job_openings' ) || ( $post_type === 'awsm_job_application' ) ) {
				$is_job_page = true;

				if ( $screen->id === 'awsm_job_openings_page_awsm-jobs-settings' ) {
					wp_enqueue_media();
					$script_deps[] = 'media-models';
				}
			}
		}

		wp_register_style( 'awsm-job-admin-global', AWSM_JOBS_PLUGIN_URL . '/assets/css/admin-global.min.css', array(), AWSM_JOBS_PLUGIN_VERSION, 'all' );
		wp_register_style( 'awsm-job-admin', AWSM_JOBS_PLUGIN_URL . '/assets/css/admin.min.css', array( 'wp-color-picker', 'awsm-jobs-general', 'awsm-job-admin-global' ), AWSM_JOBS_PLUGIN_VERSION, 'all' );
		wp_register_style( 'awsm-job-admin-overview', AWSM_JOBS_PLUGIN_URL . '/assets/css/admin-overview.min.css', array( 'awsm-job-admin' ), AWSM_JOBS_PLUGIN_VERSION, 'all' );

		wp_register_script( 'chartjs', AWSM_JOBS_PLUGIN_URL . '/assets/js/chart.min.js', array(), '3.6.0', true );

		wp_register_script( 'awsm-job-admin', AWSM_JOBS_PLUGIN_URL . '/assets/js/admin.min.js', $script_deps, AWSM_JOBS_PLUGIN_VERSION, true );
		wp_register_script( 'awsm-job-admin-overview', AWSM_JOBS_PLUGIN_URL . '/assets/js/admin-overview.min.js', array( 'awsm-job-admin', 'chartjs', 'postbox', 'wp-lists' ), AWSM_JOBS_PLUGIN_VERSION, true );

		wp_enqueue_style( 'awsm-job-admin-global' );
		if ( $is_job_page ) {
			wp_enqueue_style( 'awsm-jobs-general' );
			wp_enqueue_style( 'awsm-job-admin' );
			wp_enqueue_script( 'awsm-job-admin' );

			if ( $screen->id === AWSM_Job_Openings_Overview::$screen_id ) {
				wp_enqueue_style( 'awsm-job-admin-overview' );
				wp_enqueue_script( 'awsm-job-admin-overview' );

				// Analytics data is only needed on the overview screen, so avoid computing it on every admin request.
				wp_localize_script(
					'awsm-job-admin-overview',
					'awsmJobsAdminOverview',
					array(
						'screen_id'      => AWSM_Job_Openings_Overview::$screen_id,
						'analytics_data' => AWSM_Job_Openings_Overview::get_applications_analytics_data(),
						'default_option' => get_option( 'awsm_jobs_analytics_data', 'year' ),
						'i18n'           => array(
							'chart_label' => esc_html__( 'Applications', 'wp-job-openings' ),
						),
					)
				);
			}
		}

		wp_localize_script(
			'awsm-job-admin',
			'awsmJobsAdmin',
			array(
				'ajaxurl'                   => admin_url( 'admin-ajax.php' ),
				'plugin_url'                => AWSM_JOBS_PLUGIN_URL,
				'nonce'                     => wp_create_nonce( 'awsm-admin-nonce' ),
				'i18n'                      => array(
					'select2_no_page' => esc_html__( 'Select a page', 'wp-job-openings' ),
					'image_upload'    => array(
						'select'   => esc_html__( 'Select Image', 'wp-job-openings' ),
						'change'   => esc_html__( 'Change Image', 'wp-job-openings' ),
						'no_image' => esc_html__( 'No Image selected', 'wp-job-openings' ),
						'title'    => esc_html__( 'Select or Upload an Image', 'wp-job-openings' ),
						'btn_text' => esc_html__( 'Choose', 'wp-job-openings' ),
					),
					'edit_job_specs'  => esc_html__( 'Edit Job Specifications', 'wp-job-openings' ),
					'job_expiry'      => array(
						'required'          => esc_html__( 'Please enter the expiry date.', 'wp-job-openings' ),
						'required_datetime' => esc_html__( 'Please enter the expiry date and time.', 'wp-job-openings' ),
						'required_time'     => esc_html__( 'Please enter the expiry time.', 'wp-job-openings' ),
						'invalid'           => esc_html__( 'Please enter a valid expiry date and time.', 'wp-job-openings' ),
						'past'              => esc_html__( 'The expiry date and time must be in the future.', 'wp-job-openings' ),
					),
					'test_email'      => array(
						'empty'   => esc_html__( 'Please enter an email address.', 'wp-job-openings' ),
						'invalid' => esc_html__( 'Please enter a valid email address.', 'wp-job-openings' ),
						'sending' => esc_html__( 'Sending...', 'wp-job-openings' ),
						'error'   => esc_html__( 'The test email could not be sent. Please try again.', 'wp-job-openings' ),
					),
				),
				'jobs_timezone_offset'      => self::get_jobs_timezone_offset(),
				'specs_settings_url'        => admin_url( 'edit.php?post_type=awsm_job_openings&page=awsm-jobs-settings&tab=specifications&subtab=awsm-manage_spec-specifications-nav-subtab' ),
				'filter_items_order'        => sanitize_text_field( get_option( 'awsm_jobs_filter_items_order', 'custom' ) ),
				'awsm_filters'              => self::get_filter_specifications(),
				'awsm_filters_block'        => AWSM_Job_Openings_Block::get_block_filter_specifications(),
				'awsm_featured_image_block' => AWSM_Job_Openings_Block::get_block_featured_image_size(),
				'awsm_default_spec_keys'    => self::get_default_spec_keys(),
			)
		);
	}

	public static function get_filter_specifications( $specs_keys = array() ) {
		$awsm_filters = get_option( 'awsm_jobs_filter' );
		$spec_keys    = wp_list_pluck( $awsm_filters, 'taxonomy' );
		if ( ! is_array( $specs_keys ) ) {
			$specs_keys = explode( ',', $specs_keys );
		}
		$specs = array();
		if ( ! empty( $specs_keys ) ) {
			foreach ( $specs_keys as $spec_key ) {
				$terms = self::get_spec_terms( $spec_key );
				if ( ! empty( $terms ) ) {
					$tax_obj = get_taxonomy( $spec_key );
					if ( ! empty( $tax_obj ) ) {
						$specs[] = array(
							'key'   => $spec_key,
							'label' => $tax_obj->label,
							'terms' => $terms,
						);
					}
				}
			}
		} else {
			$taxonomy_objects = get_object_taxonomies( 'awsm_job_openings', 'objects' );
			foreach ( $taxonomy_objects as $spec => $spec_details ) {
				if ( ! in_array( $spec, $spec_keys, true ) ) {
					continue;
				}
				$terms = self::get_spec_terms( $spec );
				if ( ! empty( $terms ) ) {
					$specs[] = array(
						'key'   => $spec,
						'label' => $spec_details->label,
						'terms' => $terms,
					);
				}
			}
		}
		return $specs;
	}


	public static function get_default_spec_keys() {
		$defaults = AWSM_Job_Openings_Settings::get_default_settings( 'awsm_jobs_filter' );
		if ( is_array( $defaults ) ) {
			return wp_list_pluck( $defaults, 'taxonomy' );
		}
		return array( 'job-category', 'job-type', 'job-location' );
	}

	/**
	 * Get the available field types for job specifications.
	 *
	 * 'tags' is the original behavior (select existing values or add new ones)
	 * and stays the default for every spec without a saved field type.
	 *
	 * @since 4.2.0
	 *
	 * @return array Field type => label.
	 */
	public static function get_spec_field_types() {
		return array(
			'tags'     => esc_html__( 'Tag Input', 'wp-job-openings' ),
			'single'   => esc_html__( 'Single Select', 'wp-job-openings' ),
			'multiple' => esc_html__( 'Multi Select', 'wp-job-openings' ),
		);
	}

	/**
	 * Get the field type of a job specification, falling back to 'tags'.
	 *
	 * @since 4.2.0
	 *
	 * @param array $spec Specification data from the awsm_jobs_filter option.
	 * @return string
	 */
	public static function get_spec_field_type( $spec ) {
		$field_type = is_array( $spec ) && isset( $spec['field_type'] ) ? $spec['field_type'] : '';
		if ( ! array_key_exists( $field_type, self::get_spec_field_types() ) ) {
			$field_type = 'tags';
		}
		return $field_type;
	}

	/**
	 * Get the plural label of a job specification, falling back to the singular label.
	 *
	 * @since 4.2.0
	 *
	 * @param array $spec Specification data from the awsm_jobs_filter option.
	 * @return string
	 */
	public static function get_spec_plural_label( $spec ) {
		if ( ! is_array( $spec ) ) {
			return '';
		}
		if ( isset( $spec['plural'] ) && strlen( $spec['plural'] ) > 0 ) {
			return $spec['plural'];
		}
		return isset( $spec['filter'] ) ? $spec['filter'] : '';
	}

	/**
	 * Get the translated plural label of a job specification for display.
	 *
	 * Falls back to the (translated) singular label, so specs without a
	 * plural label keep showing exactly what they did before.
	 *
	 * @since 4.2.0
	 *
	 * @param string $taxonomy Specification key.
	 * @param string $singular_label The singular label, usually the taxonomy label.
	 * @return string
	 */
	public static function get_spec_plural_name( $taxonomy, $singular_label ) {
		$plural = '';
		$spec   = self::get_spec_by_taxonomy( $taxonomy );
		if ( isset( $spec['plural'] ) && strlen( $spec['plural'] ) > 0 ) {
			$plural = $spec['plural'];
		}
		if ( strlen( $plural ) === 0 || $plural === $singular_label ) {
			return apply_filters( 'wpml_translate_single_string', $singular_label, 'WordPress', sprintf( 'taxonomy general name: %s', $singular_label ) );
		}
		return apply_filters( 'wpml_translate_single_string', $plural, 'WordPress', sprintf( 'taxonomy plural name: %s', $plural ) );
	}

	/**
	 * Get the saved specification data for a taxonomy.
	 *
	 * @since 4.2.0
	 *
	 * @param string $taxonomy Specification key.
	 * @param array  $filters Optional. Specifications. Defaults to the awsm_jobs_filter option.
	 * @return array Empty array when not found.
	 */
	public static function get_spec_by_taxonomy( $taxonomy, $filters = null ) {
		$filters = is_array( $filters ) ? $filters : get_option( 'awsm_jobs_filter' );
		if ( is_array( $filters ) ) {
			foreach ( $filters as $filter ) {
				if ( isset( $filter['taxonomy'] ) && $taxonomy === $filter['taxonomy'] ) {
					return $filter;
				}
			}
		}
		return array();
	}

	public static function get_spec_terms( $spec ) {
		$terms_args = array(
			'taxonomy'   => $spec,
			'hide_empty' => true,
		);
		$terms      = get_terms( $terms_args );
		if ( is_wp_error( $terms ) ) {
			$terms = array();
		}
		return $terms;
	}

	public static function get_template_path( $template_name, $sub_dir_name = false ) {
		$path        = $rel_path = ''; // phpcs:ignore Squiz.PHP.DisallowMultipleAssignments.Found
		$plugin_base = 'wp-job-openings';
		if ( ! empty( $sub_dir_name ) ) {
			$rel_path .= "/{$sub_dir_name}";
		}
		$rel_path      .= "/{$template_name}";
		$theme_base_dir = trailingslashit( get_stylesheet_directory() );
		if ( file_exists( $theme_base_dir . $plugin_base . $rel_path ) ) {
			$path = $theme_base_dir . $plugin_base . $rel_path;
		} else {
			$path = AWSM_JOBS_PLUGIN_DIR . '/inc/templates' . $rel_path;
		}
		/**
		 * Filters the template path.
		 *
		 * @since 2.3.0
		 *
		 * @param string $path Template path.
		 * @param string $template_name Template name.
		 * @param string $sub_dir_name Subdirectory name.
		 */
		return apply_filters( 'awsm_jobs_template_path', $path, $template_name, $sub_dir_name );
	}

	public function body_classes( $classes ) {
		global $wp_query;
		if ( is_page() ) {
			$job_listing_page_id = get_option( 'awsm_select_page_listing', get_option( 'awsm_jobs_default_listing_page_id' ) );
			$current_page_id     = $wp_query->get_queried_object_id();
			if ( $current_page_id == $job_listing_page_id ) {
				$classes[] = 'listing-page-awsm_job_openings';
			}
		}
		if ( is_singular( 'awsm_job_openings' ) ) {
			$job_details_template = get_option( 'awsm_jobs_details_page_template', 'default' );
			if ( $job_details_template === 'custom' ) {
				$key = array_search( 'awsm_job_openings-template-default', $classes );
				if ( $key !== false ) {
					$classes[ $key ] = 'awsm_job_openings-template-custom';
				}
			}
		}
		return $classes;
	}

	public static function is_default_pagination( $shortcode_atts = array() ) {
		$type = get_option( 'awsm_jobs_pagination_type', 'modern' );
		if ( ! empty( $shortcode_atts['pagination'] ) ) {
			$type = $shortcode_atts['pagination'];
		}
		if ( $type !== 'classic' ) {
			$type = 'modern';
		}
		return $type === 'modern';
	}

	public function awsm_jobs_content( $content ) {
		if ( ! is_singular( 'awsm_job_openings' ) || ! in_the_loop() || ! is_main_query() ) {
			return $content;
		}

		ob_start();
		include self::get_template_path( 'job-content.php' );
		return ob_get_clean();
	}

	public function jobs_single_template( $single_template ) {
		global $post;
		if ( is_object( $post ) && $post->post_type === 'awsm_job_openings' ) {
			$job_details_template = get_option( 'awsm_jobs_details_page_template', 'default' );
			if ( $job_details_template === 'custom' ) {
				$single_template = self::get_template_path( 'single-job.php' );
			}
		}
		return $single_template;
	}

	public function jobs_archive_template( $archive_template ) {
		global $post;
		if ( is_object( $post ) && $post->post_type === 'awsm_job_openings' ) {
			$template_enabled = get_option( 'awsm_jobs_archive_page_template', 'plugin' );
			if ( $template_enabled === 'plugin' ) {
				$archive_template = self::get_template_path( 'archive-job.php' );
			}
		}
		return $archive_template;
	}

	public function awsm_admin_single_title() {
		global $post, $title, $action, $current_screen;
		if ( isset( $current_screen->post_type ) && $current_screen->post_type === 'awsm_job_application' && $action === 'edit' ) {
			/* translators: %1$s: application id, %2$s: job title */
			$title = esc_html( sprintf( __( 'Application #%1$s for %2$s', 'wp-job-openings' ), $post->ID, get_post_meta( $post->ID, 'awsm_apply_for', true ) ) ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
		}
	}

	public function awsm_admin_single_subtitle( $post ) {
		global $action;
		if ( $post->post_type === 'awsm_job_application' && $action === 'edit' ) {
			$date = date_i18n( get_awsm_jobs_time_format( 'application-view' ) . ', ' . get_awsm_jobs_date_format( 'application-view' ), strtotime( $post->post_date ) );
			/* translators: %s: application submission time */
			$submitted_date = sprintf( __( 'Submitted on %s', 'wp-job-openings' ), $date );
			$subtitle       = '<span class="awsm-application-submission-date">' . esc_html( $submitted_date ) . '</span>';
			$user_ip        = get_post_meta( $post->ID, 'awsm_applicant_ip', true );
			if ( ! empty( $user_ip ) ) {
				$subtitle .= ' <span class="awsm-applicant-ip">' . esc_html( __( 'from IP ', 'wp-job-openings' ) . $user_ip ) . '</span>';
			}
			echo '<p class="awsm-application-submission-info">' . $subtitle . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	}

	public function awsm_jobs_taxonomies( $specs = array() ) {
		if ( empty( $specs ) ) {
			$specs = get_option( 'awsm_jobs_filter' );
		}
		if ( ! empty( $specs ) ) {
			foreach ( $specs as $spec ) {
				if ( isset( $spec['taxonomy'], $spec['filter'] ) ) {
					$taxonomy   = $spec['taxonomy'];
					$tax_length = strlen( $taxonomy );

					if ( ! taxonomy_exists( $taxonomy ) && ( $tax_length > 0 && $tax_length <= 32 ) ) {
						$args = array(
							'labels'       => array( 'name' => $spec['filter'] ),
							'show_ui'      => false,
							'show_in_menu' => false,
							'query_var'    => true,
							'rewrite'      => array( 'slug' => $taxonomy ),
						);

						$args = apply_filters( 'awsm_jobs_tax_args', $args, $taxonomy );
						register_taxonomy( $taxonomy, array( 'awsm_job_openings' ), $args );
					}
				}
			}
		}
	}

	/**
	 * Store the specification tag order as term meta.
	 *
	 * Runs only when specifications are saved (never on init), and writes
	 * only when the stored order differs, to avoid redundant UPDATE queries.
	 *
	 * @param array $specs Job specifications.
	 */
	public function update_specs_terms_order( $specs ) {
		if ( empty( $specs ) || ! is_array( $specs ) ) {
			return;
		}
		foreach ( $specs as $spec ) {
			if ( empty( $spec['taxonomy'] ) || empty( $spec['tags'] ) || ! taxonomy_exists( $spec['taxonomy'] ) ) {
				continue;
			}
			$taxonomy  = $spec['taxonomy'];
			$spec_tags = array_values( $spec['tags'] );

			// Fetch all terms for this spec in one query, with their meta primed in one more.
			$terms = get_terms(
				array(
					'taxonomy'               => $taxonomy,
					'name'                   => $spec_tags,
					'hide_empty'             => false,
					'update_term_meta_cache' => true,
				)
			);
			if ( is_wp_error( $terms ) || empty( $terms ) ) {
				continue;
			}

			$terms_by_name = array();
			foreach ( $terms as $term ) {
				$key = $this->term_name_key( $term->name, $taxonomy );
				if ( ! isset( $terms_by_name[ $key ] ) ) {
					$terms_by_name[ $key ] = $term;
				}
			}

			foreach ( $spec_tags as $index => $tag_name ) {
				$key = $this->term_name_key( $tag_name, $taxonomy );
				if ( ! isset( $terms_by_name[ $key ] ) ) {
					continue;
				}
				$term_id = $terms_by_name[ $key ]->term_id;
				// Meta is stored as a string; compare as string so unchanged values are skipped.
				$order = (string) $index;
				if ( get_term_meta( $term_id, 'awsm_job_tag_order', true ) !== $order ) {
					update_term_meta( $term_id, 'awsm_job_tag_order', $order );
				}
			}
		}
	}

	/**
	 * Normalize a term name the way WP_Term_Query does for its 'name' lookup,
	 * so spec tags (e.g. "R&D") map to stored names (e.g. "R&amp;D").
	 * Lowercased because the database comparison is case-insensitive.
	 *
	 * @param string $name     Term name.
	 * @param string $taxonomy Taxonomy.
	 * @return string
	 */
	private function term_name_key( $name, $taxonomy ) {
		$name = stripslashes( sanitize_term_field( 'name', $name, 0, $taxonomy, 'db' ) );
		return function_exists( 'mb_strtolower' ) ? mb_strtolower( $name ) : strtolower( $name );
	}

	public function insert_specs_terms( $specs ) {

		if ( ! empty( $specs ) ) {
			foreach ( $specs as $spec ) {
				$taxonomy = $spec['taxonomy'];
				if ( ! empty( $spec['tags'] ) ) {
					foreach ( $spec['tags'] as $spec_tag ) {
						$slug = sanitize_title( $spec_tag );
						if ( ! get_term_by( 'slug', $slug, $taxonomy ) ) {
							$args = array( 'slug' => $slug );
							wp_insert_term( $spec_tag, $taxonomy, $args );
						}
					}
				}
			}
		}
	}

	public function unregister_awsm_jobs_taxonomies() {
		$remove_filters = get_option( 'awsm_jobs_remove_filters' );
		if ( ! empty( $remove_filters ) ) {
			foreach ( $remove_filters as $filter ) {
				if ( taxonomy_exists( $filter ) ) {
					unregister_taxonomy_for_object_type( $filter, 'awsm_job_openings' );
				}
			}
			update_option( 'awsm_jobs_remove_filters', '' );
		}
	}

	public function sanitize_term( $term ) {
		return trim( wp_strip_all_tags( $term ) );
	}

	/**
	 * Keep post_status in sync with awsm_job_expiry after a block editor
	 * REST save — see register_job_expiry_meta() and the added_action()
	 * call above for why this can't rely on the save_post hook.
	 */
	public function sync_job_status_with_expiry( $post ) {
		if ( ! $post || $post->post_type !== 'awsm_job_openings' || $post->post_status === 'trash' ) {
			return;
		}

		if ( get_post_meta( $post->ID, 'awsm_set_exp_list', true ) !== 'set_listing' ) {
			return;
		}

		$awsm_job_expiry = get_post_meta( $post->ID, 'awsm_job_expiry', true );
		if ( empty( $awsm_job_expiry ) ) {
			return;
		}

		$expiration_time = self::get_job_expiry_timestamp( $awsm_job_expiry );
		if ( false === $expiration_time ) {
			return;
		}
		$new_status = null;

		// Only ever auto-expire a job that is actually publish-ed — 'expired' is
		// registered with 'public' => true, so flipping a draft/pending/future
		// post straight to it would make unpublished content publicly reachable.
		if ( $expiration_time < time() && $post->post_status === 'publish' ) {
			$new_status = 'expired';
		} elseif ( $expiration_time > time() && $post->post_status === 'expired' ) {
			$new_status = 'publish';
		}

		if ( null !== $new_status ) {
			remove_action( 'rest_after_insert_awsm_job_openings', array( $this, 'sync_job_status_with_expiry' ), 10 );
			wp_update_post(
				array(
					'ID'          => $post->ID,
					'post_status' => $new_status,
				)
			);
			add_action( 'rest_after_insert_awsm_job_openings', array( $this, 'sync_job_status_with_expiry' ), 10, 1 );
		}
	}

	public function awsm_job_save_post( $post_id, $post ) {
		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
			return;
		}

		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}

		if ( $post->post_type === 'awsm_job_openings' ) {
			if ( defined( 'DOING_AJAX' ) && DOING_AJAX && isset( $_POST['action'] ) && $_POST['action'] === 'inline-save' ) {
				$expiry_on_list  = isset( $_POST['awsm_set_exp_list'] ) ? sanitize_text_field( $_POST['awsm_set_exp_list'] ) : '';
				$awsm_job_expiry = isset( $_POST['awsm_job_expiry'] ) ? sanitize_text_field( $_POST['awsm_job_expiry'] ) : '';
				$display_list    = isset( $_POST['awsm_exp_list_display'] ) ? sanitize_text_field( $_POST['awsm_exp_list_display'] ) : '';
				$job_expiry_meta = array(
					'awsm_set_exp_list'     => $expiry_on_list,
					'awsm_job_expiry'       => $awsm_job_expiry,
					'awsm_exp_list_display' => $display_list,
				);
				foreach ( $job_expiry_meta as $meta_key => $meta_value ) {
					$olddata = get_post_meta( $post_id, $meta_key, true );
					if ( ! empty( $meta_value ) ) {
						if ( $meta_value !== $olddata && $expiry_on_list === 'set_listing' ) {
							update_post_meta( $post_id, $meta_key, $meta_value );
						} elseif ( empty( $expiry_on_list ) ) {
							delete_post_meta( $post_id, $meta_key, $meta_value );
						}
					} else {
						delete_post_meta( $post_id, $meta_key, $olddata );
					}
				}

				// Check if the job should be expired
				$expiration_time = ( $expiry_on_list === 'set_listing' && ! empty( $awsm_job_expiry ) ) ? self::get_job_expiry_timestamp( $awsm_job_expiry ) : false;
				if ( false !== $expiration_time ) {
					// Only auto-expire an actually-published job — 'expired' is public,
					// so flipping a draft/pending/future post straight to it would make
					// unpublished content publicly reachable.
					if ( $expiration_time < time() && $post->post_status === 'publish' ) {
						$post_data                = array();
						$post_data['ID']          = $post_id;
						$post_data['post_status'] = 'expired';
						// unhook this function so it doesn't loop infinitely
						remove_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100 );
						wp_update_post( $post_data );
						// now, re-hook this function
						add_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100, 2 );
					} elseif ( $post->post_status === 'expired' && $expiration_time > time() ) {
						// Future expiry date set on an expired job — restore to published
						$post_data                = array();
						$post_data['ID']          = $post_id;
						$post_data['post_status'] = 'publish';
						remove_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100 );
						wp_update_post( $post_data );
						add_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100, 2 );
					}
				} elseif ( $post->post_status === 'expired' ) {
					// If a job is expired but no expiry date is set, restore expiry meta
					update_post_meta( $post_id, 'awsm_set_exp_list', 'set_listing' );
					update_post_meta( $post_id, 'awsm_job_expiry', gmdate( 'Y-m-d' ) );
				}
			}
		}

		if ( ! isset( $_POST['awsm_jobs_posts_nonce'] ) ) {
			return;
		}

		if ( ! wp_verify_nonce( $_POST['awsm_jobs_posts_nonce'], 'awsm_save_post_meta' ) ) {
			return;
		}

		if ( $post->post_type === 'awsm_job_openings' ) {
			// handle job specifications.
			if ( isset( $_POST['awsm_job_spec_terms'] ) ) {
				$specs = $_POST['awsm_job_spec_terms'];
				if ( ! empty( $specs ) ) {
					$awsm_filters = get_option( 'awsm_jobs_filter' );
					foreach ( $specs as $taxonomy => $spec_terms ) {
						if ( taxonomy_exists( $taxonomy ) ) {
							$field_type = self::get_spec_field_type( self::get_spec_by_taxonomy( $taxonomy, $awsm_filters ) );
							if ( 'tags' !== $field_type ) {
								// Select field types only accept options configured in the settings, never new terms.
								$terms = array();
								foreach ( (array) $spec_terms as $spec_term ) {
									if ( is_numeric( $spec_term ) ) {
										$term = get_term( intval( $spec_term ), $taxonomy );
										if ( $term instanceof WP_Term ) {
											$terms[] = $term->term_id;
										}
									}
								}
								$terms = array_unique( $terms );
								if ( 'single' === $field_type ) {
									$terms = array_slice( $terms, 0, 1 );
								}
								wp_set_object_terms( $post_id, $terms, $taxonomy, false );
								continue;
							}

							$terms      = array();
							$spec_terms = array_unique( $spec_terms );
							foreach ( $spec_terms as $spec_term ) {
								$spec_term = wp_unslash( $spec_term );
								if ( is_numeric( $spec_term ) ) {
									$term = intval( $spec_term );
									if ( ! empty( $term ) ) {
										$terms[] = $term;
									}
								} else {
									$term = $this->sanitize_term( $spec_term );
									if ( strlen( $term ) > 0 ) {
										if ( is_string( $spec_term ) && strpos( $spec_term, 'awsm-term-id-' ) !== false ) {
											$term = str_replace( 'awsm-term-id-', '', $spec_term );
										}
										$terms[] = $term;
									}
								}
							}
							wp_set_object_terms( $post_id, $terms, $taxonomy, false );
						}
					}
				}
			}

			// Handle job expiry via the classic $_POST fields — only relevant when
			// the classic Job Expiry metabox actually rendered them (i.e. not the
			// block editor, which saves these fields via REST; see
			// register_job_expiry_meta() and the Job Expiry Gutenberg panel).
			// Skipping this for the block editor avoids deleting the REST-saved
			// values, since $_POST won't contain these keys in that context.
			// use_block_editor_for_post() (not the _post_type() variant) is required
			// so this respects a per-post Classic Editor switch.
			//
			// It is NOT sufficient alone, though: WordPress core's own
			// use_block_editor_for_post() hard-codes a `return false` whenever
			// $_GET['meta-box-loader'] is set — the block editor's own internal
			// request for re-rendering/resubmitting legacy (non-REST) meta boxes,
			// which fires on every block-editor save regardless of Classic Editor.
			// Without also excluding that here, this block wrongly treats the
			// meta-box-loader's request as a genuine classic submission, sees no
			// expiry fields in ITS $_POST (they were never rendered into that
			// legacy form), and deletes the value the REST save just wrote moments
			// earlier — on every single block-editor save. See wp-includes/post.php
			// use_block_editor_for_post() for the core source of that override.
			if ( ! use_block_editor_for_post( $post ) && ! isset( $_GET['meta-box-loader'] ) ) {
				$expiry_on_list  = isset( $_POST['awsm_set_exp_list'] ) ? sanitize_text_field( $_POST['awsm_set_exp_list'] ) : '';
				$awsm_job_expiry = isset( $_POST['awsm_job_expiry'] ) ? sanitize_text_field( $_POST['awsm_job_expiry'] ) : '';
				$display_list    = isset( $_POST['awsm_exp_list_display'] ) ? sanitize_text_field( $_POST['awsm_exp_list_display'] ) : '';
				$job_expiry_meta = array(
					'awsm_set_exp_list'     => $expiry_on_list,
					'awsm_job_expiry'       => $awsm_job_expiry,
					'awsm_exp_list_display' => $display_list,
				);
				foreach ( $job_expiry_meta as $meta_key => $meta_value ) {
					$olddata = get_post_meta( $post_id, $meta_key, true );
					if ( ! empty( $meta_value ) ) {
						if ( $meta_value !== $olddata && $expiry_on_list === 'set_listing' ) {
							update_post_meta( $post_id, $meta_key, $meta_value );
						} elseif ( empty( $expiry_on_list ) ) {
							delete_post_meta( $post_id, $meta_key, $meta_value );
						}
					} else {
						delete_post_meta( $post_id, $meta_key, $olddata );
					}
				}

				$expiration_time = ( $expiry_on_list === 'set_listing' && ! empty( $awsm_job_expiry ) ) ? self::get_job_expiry_timestamp( $awsm_job_expiry ) : false;
				if ( false !== $expiration_time ) {
					// Only auto-expire an actually-published job — 'expired' is public,
					// so flipping a draft/pending/future post straight to it would make
					// unpublished content publicly reachable.
					if ( $expiration_time < time() && $post->post_status === 'publish' ) {
						$post_data                = array();
						$post_data['ID']          = $post_id;
						$post_data['post_status'] = 'expired';
						// unhook this function so it doesn't loop infinitely
						remove_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100 );
						wp_update_post( $post_data );
						// now, re-hook this function
						add_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100, 2 );
					} elseif ( $post->post_status === 'expired' && $expiration_time > time() ) {
						// Future expiry date set on an expired job — restore to published
						$post_data                = array();
						$post_data['ID']          = $post_id;
						$post_data['post_status'] = 'publish';
						remove_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100 );
						wp_update_post( $post_data );
						add_action( 'save_post', array( $this, 'awsm_job_save_post' ), 100, 2 );
					}
				} elseif ( $post->post_status === 'expired' ) {
						update_post_meta( $post_id, 'awsm_set_exp_list', 'set_listing' );
						update_post_meta( $post_id, 'awsm_job_expiry', gmdate( 'Y-m-d' ) );
				}
			}

			$rated_status = intval( get_option( 'awsm_jobs_plugin_rating' ) );
			if ( $rated_status !== 1 ) {
				$count      = wp_count_posts( 'awsm_job_openings' );
				$jobs_count = $count->publish + $count->expired;
				$this->enable_plugin_rating( $jobs_count );
			}
		}
	}

	public function delete_attachment_post( $post_id ) {
		if ( get_post_type( $post_id ) === 'awsm_job_application' ) {
			$attachment_id = get_post_meta( $post_id, 'awsm_attachment_id', true );
			if ( ! empty( $attachment_id ) ) {
				wp_delete_attachment( $attachment_id );
			}
		}
	}

	public function redirect_attachment_page() {
		if ( is_attachment() ) {
			global $post;
			$post_parent = $post->post_parent;
			if ( ! empty( $post_parent ) ) {
				$post_type = get_post_type( $post_parent );
				if ( $post_type === 'awsm_job_openings' || $post_type === 'awsm_job_application' ) {
					$redirect = true;
					if ( $post_type === 'awsm_job_openings' ) {
						$redirect       = false;
						$attachment_url = wp_get_attachment_url( $post->ID );
						if ( ! empty( $attachment_url ) && strpos( $attachment_url, 'awsm-job-openings/' ) !== false ) {
							$redirect = true;
						}
					}
					if ( $redirect ) {
						wp_safe_redirect( esc_url( home_url( '/' ) ), 301 );
						exit;
					}
				}
			}
		}
	}

	public function awsm_job_application_action_links( $views ) {
		$remove_views = array( 'publish', 'mine', 'future', 'sticky', 'draft', 'pending' );
		foreach ( $remove_views as $view ) {
			if ( isset( $views[ $view ] ) ) {
				unset( $views[ $view ] );
			}
		}
		return $views;
	}

	public function awsm_job_application_bulk_actions( $actions ) {
		unset( $actions['edit'] );
		return $actions;
	}

	public function awsm_posts_row_actions( $actions, $post ) {
		if ( ! current_user_can( 'edit_applications', $post->ID ) ) {
			return $actions;
		}
		if ( $post->post_type === 'awsm_job_openings' ) {
			$actions['view_applications'] = sprintf( '<a href="%1$s">%2$s</a>', esc_url( admin_url( 'edit.php?post_type=awsm_job_application&awsm_filter_posts=' . $post->ID ) ), esc_html__( 'Applications', 'wp-job-openings' ) );
		}
		if ( $post->post_type === 'awsm_job_application' ) {
			unset( $actions['inline hide-if-no-js'] );
		}
		return $actions;
	}

	public function awsm_job_application_screen_layout() {
		$screen = get_current_screen();
		if ( ! empty( $screen ) ) {
			if ( $screen->base === 'post' && $screen->post_type === 'awsm_job_application' && $screen->id === 'awsm_job_application' ) {
				add_screen_option(
					'layout_columns',
					apply_filters(
						'awsm_job_application_screen_layout_options',
						array(
							'default' => 2,
							'max'     => 2,
						)
					)
				);
			}
		}
	}

	public static function get_listings_per_page( $shortcode_atts ) {
		return ( isset( $shortcode_atts['listings'] ) && is_numeric( $shortcode_atts['listings'] ) && $shortcode_atts['listings'] > 0 ) ? intval( $shortcode_atts['listings'] ) : get_option( 'awsm_jobs_list_per_page' );
	}

	public static function awsm_job_query_args( $filters = array(), $shortcode_atts = array(), $is_term_or_slug = array() ) {
		$args = array();
		if ( is_tax() ) {
			$q_obj           = get_queried_object();
			$taxonomy        = $q_obj->taxonomy;
			$term_id         = $q_obj->term_id;
			$filters         = array( $taxonomy => $term_id );
			$is_term_or_slug = array( $taxonomy => 'term_id' );
		}

		if ( ! empty( $filters ) ) {
			foreach ( $filters as $taxonomy => $term_ids ) {
				if ( ! empty( $term_ids ) ) {
					$field               = isset( $is_term_or_slug[ $taxonomy ] ) ? $is_term_or_slug[ $taxonomy ] : 'term_id';
					$spec                = array(
						'taxonomy' => $taxonomy,
						'field'    => $field,
						'terms'    => $term_ids,
					);
					$args['tax_query'][] = $spec;
				}
			}
		}

		$list_per_page          = self::get_listings_per_page( $shortcode_atts );
		$hide_expired_jobs      = get_option( 'awsm_jobs_expired_jobs_listings' );
		$args['post_type']      = 'awsm_job_openings';
		$args['posts_per_page'] = $list_per_page;
		if ( $hide_expired_jobs === 'expired' ) {
			if ( $list_per_page > 0 ) {
				$args['post_status'] = array( 'publish' );
			} else {
				$args['numberposts'] = -1;
			}
		} else {
			$args['post_status'] = array( 'publish', 'expired' );
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Missing
		if ( ! self::is_default_pagination( $shortcode_atts ) && ! isset( $_POST['awsm_pagination_base'] ) ) {
			if ( is_front_page() || is_home() ) {
				$paged = get_query_var( 'page' ) ? absint( get_query_var( 'page' ) ) : 1;
			} else {
				$paged = get_query_var( 'paged' ) ? absint( get_query_var( 'paged' ) ) : 1;
			}
			$args['paged'] = $paged;
		}

		/**
		 * Filters the arguments for the jobs query.
		 *
		 * @since 1.4
		 *
		 * @param array $args arguments.
		 * @param array $filters Applicable filters.
		 * @param array $shortcode_atts Shortcode attributes.
		 */
		return apply_filters( 'awsm_job_query_args', $args, $filters, $shortcode_atts );
	}

	public static function get_job_listing_view( $shortcode_atts = array() ) {
		$view    = 'list';
		$options = get_option( 'awsm_jobs_listing_view' );
		if ( $options === 'grid-view' ) {
			$view = 'grid';
		}
		/**
		 * Filters the job listing view.
		 *
		 * @since 3.1.0
		 *
		 * @param string $view Listing view - list or grid.
		 * @param array $shortcode_atts Shortcode attributes.
		 */
		return apply_filters( 'awsm_job_listing_view', $view, $shortcode_atts );
	}

	public static function get_job_listing_view_class( $shortcode_atts = array() ) {
		$view       = self::get_job_listing_view( $shortcode_atts );
		$view_class = 'awsm-lists';
		if ( $view === 'grid' ) {
			$number_columns = get_option( 'awsm_jobs_number_of_columns' );
			$view_class     = 'awsm-row';
			$column_class   = 'awsm-grid-col-' . $number_columns;
			if ( $number_columns == 1 ) {
				$column_class = 'awsm-grid-col';
			}
			$view_class .= ' ' . $column_class;
		}
		/**
		 * Filters the job listing view class.
		 *
		 * @since 1.1.0
		 * @since 3.1.0 The `$shortcode_atts` parameter was added.
		 *
		 * @param string $view_class Class names.
		 * @param array $shortcode_atts The shortcode attributes.
		 */
		$view_class = apply_filters( 'awsm_job_listing_view_class', $view_class, $shortcode_atts );
		return sprintf( 'awsm-job-listings %s', $view_class );
	}


	public static function get_current_language() {
		$current_lang = null;
		// WPML and Polylang support.
		if ( defined( 'ICL_SITEPRESS_VERSION' ) || defined( 'POLYLANG_VERSION' ) ) {
			$current_lang = apply_filters( 'wpml_current_language', null );
		}
		return $current_lang;
	}

	public static function set_current_language( $language ) {
		// WPML and Polylang support.
		if ( defined( 'ICL_SITEPRESS_VERSION' ) || defined( 'POLYLANG_VERSION' ) ) {
			do_action( 'wpml_switch_language', $language );
		}
	}

	public static function get_job_listing_data_attrs( $shortcode_atts = array() ) {
		$attrs             = array();
		$attrs['listings'] = self::get_listings_per_page( $shortcode_atts );
		$attrs['specs']    = isset( $shortcode_atts['specs'] ) ? $shortcode_atts['specs'] : '';

		$current_lang = self::get_current_language();
		if ( ! empty( $current_lang ) ) {
			$attrs['lang'] = $current_lang;
		}

		// Read-only reflection of the current URL's search/sort state into data-* attributes
		// (escaped on output in awsm_jobs_data_attrs()); no state mutation, so no nonce is needed here.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		if ( isset( $_GET['jq'] ) ) {
			$attrs['search'] = sanitize_text_field( wp_unslash( $_GET['jq'] ) );
		}

		if ( isset( $_GET['sort'] ) ) {
			$attrs['sort'] = sanitize_text_field( wp_unslash( $_GET['sort'] ) );
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended

		if ( isset( $shortcode_atts['loadmore'] ) && $shortcode_atts['loadmore'] === 'no' ) {
				$attrs['loadmore'] = 'no';
		}

		if ( is_tax() ) {
			$q_obj             = get_queried_object();
			$attrs['taxonomy'] = $q_obj->taxonomy;
			$attrs['term-id']  = $q_obj->term_id;
		}
		/**
		 * Filters the data attributes for the job listings div element.
		 *
		 * @since 1.1.0
		 * @since 3.1.0 The `$shortcode_atts` parameter was added.
		 *
		 * @param array $attrs The data attributes.
		 * @param array $shortcode_atts The shortcode attributes.
		 */
		return apply_filters( 'awsm_job_listing_data_attrs', $attrs, $shortcode_atts );
	}

	public static function get_job_details_class() {
		$column_class       = '';
		$job_details_layout = get_option( 'awsm_jobs_details_page_layout' );
		if ( $job_details_layout === 'two' ) {
			$column_class = ' awsm-col-2';
		}
		return apply_filters( 'awsm_job_details_class', $column_class );
	}

	public static function get_job_expiry_details( $post_id, $post_status ) {
		$content         = '';
		$display         = false;
		$expiry_date     = get_post_meta( $post_id, 'awsm_job_expiry', true );
		$display_in_list = get_post_meta( $post_id, 'awsm_exp_list_display', true );
		if ( $display_in_list === 'list_display' && ( get_option( 'awsm_jobs_hide_expiry_date' ) !== 'hide_date' ) ) {
			$display = true;
		}
		if ( ! empty( $expiry_date ) && $display ) {
			$timestamp = strtotime( $expiry_date );
			if ( $timestamp !== false ) {
				$display_status = esc_html__( 'Closing on', 'wp-job-openings' );
				$expiry_time    = self::get_job_expiry_timestamp( $expiry_date );
				if ( $post_status === 'expired' || ( false !== $expiry_time && $expiry_time < time() ) ) {
					$display_status = esc_html__( 'Expired on', 'wp-job-openings' );
				}
				$content = sprintf(
					'<div class="awsm-job-expiry-details"><span class="awsm-job-expiration-label">%1$s:</span> <span class="awsm-job-expiration-content">%2$s</span></div>',
					esc_html( $display_status ),
					esc_html( date_i18n( get_awsm_jobs_date_format( 'expiry', __( 'M j, Y', 'wp-job-openings' ) ), $timestamp ) )
				);
			}
		}
		return apply_filters( 'awsm_job_expiry_details_content', $content );
	}

	public static function get_specifications_content( $post_id, $display_label, $filter_data = array(), $listing_specs = array(), $has_term_link = true ) {
		$spec_content = '';
		$filter_data  = ! empty( $filter_data ) ? $filter_data : get_option( 'awsm_jobs_filter' );
		if ( ! empty( $filter_data ) ) {
			$spec_keys          = wp_list_pluck( $filter_data, 'taxonomy' );
			$taxonomies         = get_object_taxonomies( 'awsm_job_openings', 'objects' );
			$show_icon          = get_option( 'awsm_jobs_show_specs_icon', 'show_icon' );
			$is_specs_clickable = get_option( 'awsm_jobs_make_specs_clickable' );

			foreach ( $taxonomies as $taxonomy => $options ) {
				if ( ! in_array( $taxonomy, $spec_keys, true ) ) {
					continue;
				}

				$display = true;
				if ( ! empty( $listing_specs ) ) {
					$display = false;
					if ( isset( $listing_specs['specs'] ) && is_array( $listing_specs['specs'] ) && in_array( $taxonomy, $listing_specs['specs'] ) ) {
						$display = true;
					}
				}

				if ( $display ) {
					$terms = get_the_terms( $post_id, $taxonomy );

					/** Filter the job specification terms. */
					$terms = apply_filters( 'awsm_job_spec_terms', $terms, $post_id, $taxonomy );

					if ( $terms !== false && ( ! is_wp_error( $terms ) ) ) {
						$spec_label = $spec_icon = $spec_terms = ''; // phpcs:ignore Squiz.PHP.DisallowMultipleAssignments.Found

						if ( $display_label ) {
							$spec_name  = apply_filters( 'wpml_translate_single_string', $options->label, 'WordPress', sprintf( 'taxonomy general name: %s', $options->label ) );
							$spec_label = '<span class="awsm-job-specification-label"><strong>' . $spec_name . ': </strong></span>';
						}

						// Get icon and filter data
						$current_filter = null;
						foreach ( $filter_data as $filter ) {
							if ( $taxonomy === $filter['taxonomy'] ) {
								$current_filter = $filter;
								if ( ! empty( $filter['icon'] ) ) {
									if ( ! is_singular( 'awsm_job_openings' ) || $show_icon === 'show_icon' ) {
										$spec_icon = sprintf( '<i class="awsm-job-icon-%1$s"></i>', esc_attr( $filter['icon'] ) );
									}
								}
								break;
							}
						}

						// Order terms according to the admin-configured setting.
						$filter_items_order = get_option( 'awsm_jobs_filter_items_order', 'custom' );
						if ( 'alpha_asc' === $filter_items_order ) {
							$ordered_terms = wp_list_sort( $terms, 'name', 'ASC' );
						} elseif ( 'alpha_desc' === $filter_items_order ) {
							$ordered_terms = wp_list_sort( $terms, 'name', 'DESC' );
						} else {
							// Custom ordering: terms with term_order meta (by saved position) first,
							// then newly added terms without term_order meta (by term_id/insertion order).
							$terms_with_order    = get_terms(
								array(
									'taxonomy'   => $taxonomy,
									'object_ids' => $post_id,
									'meta_key'   => 'term_order',
									'orderby'    => 'meta_value_num',
									'order'      => 'ASC',
									'hide_empty' => false,
								)
							);
							$terms_without_order = get_terms(
								array(
									'taxonomy'   => $taxonomy,
									'object_ids' => $post_id,
									'orderby'    => 'id',
									'order'      => 'ASC',
									'hide_empty' => false,
									'meta_query' => array(
										array(
											'key'     => 'term_order',
											'compare' => 'NOT EXISTS',
										),
									),
								)
							);
							$ordered_terms       = array_merge(
								is_wp_error( $terms_with_order ) ? array() : $terms_with_order,
								is_wp_error( $terms_without_order ) ? array() : $terms_without_order
							);
						}

						// Generate terms HTML
						foreach ( $ordered_terms as $term ) {
							$term_link = get_term_link( $term );
							if ( ! is_singular( 'awsm_job_openings' ) || $is_specs_clickable !== 'make_clickable' || is_wp_error( $term_link ) || ! $has_term_link ) {
								$spec_terms .= '<span class="awsm-job-specification-term">' . esc_html( $term->name ) . '</span> ';
							} else {
								$spec_terms .= sprintf( '<a href="%2$s" class="awsm-job-specification-term">%1$s</a> ', esc_html( $term->name ), esc_url( $term_link ) );
							}
						}

						$spec_item_content = sprintf( '<div class="awsm-job-specification-item awsm-job-specification-%2$s">%1$s</div>', $spec_icon . $spec_label . $spec_terms, esc_attr( $taxonomy ) );

						/** Filters the job specification item content. */
						$spec_item_content = apply_filters( 'awsm_job_spec_item_content', $spec_item_content, $post_id, $taxonomy );
						$spec_content     .= $spec_item_content;
					}
				}
			}
		}

		if ( ! empty( $spec_content ) ) {
			$spec_content = sprintf( '<div class="awsm-job-specification-wrapper">%1$s</div>', $spec_content );
		}

		$spec_content = apply_filters_deprecated( 'awsm_specification_content', array( $spec_content, $post_id ), '2.3.0', 'awsm_job_specs_content' );

		/** Filters the job specifications content. */
		return apply_filters( 'awsm_job_specs_content', $spec_content, $post_id );
	}
	public static function display_specifications_content( $post_id, $pos, $echo = true ) {
		$content       = '';
		$show_job_spec = get_option( 'awsm_jobs_specification_job_detail', 'show_in_detail' );
		$spec_position = get_option( 'awsm_jobs_specs_position', 'below_content' );
		if ( $spec_position === $pos && $show_job_spec === 'show_in_detail' ) {
			$content = sprintf( '<div class="awsm-job-specifications-container %2$s"><div class="awsm-job-specifications-row">%1$s</div></div>', self::get_specifications_content( $post_id, true ), esc_attr( 'awsm_job_spec_' . $pos ) );
		}
		if ( $echo ) {
			echo $content; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		} else {
			return $content;
		}
	}

	public function job_spec_structured_data( $post ) {
		$data              = array();
		$default_emp_types = array(
			'FULL_TIME'  => __( 'Full Time', 'wp-job-openings' ),
			'PART_TIME'  => __( 'Part Time', 'wp-job-openings' ),
			'CONTRACTOR' => __( 'Freelance', 'wp-job-openings' ),
			'TEMPORARY'  => __( 'Temporary', 'wp-job-openings' ),
			'INTERN'     => __( 'Intern', 'wp-job-openings' ),
			'VOLUNTEER'  => __( 'Volunteer', 'wp-job-openings' ),
			'PER_DIEM'   => __( 'Per Diem', 'wp-job-openings' ),
			'OTHER'      => __( 'Other', 'wp-job-openings' ),
		);
		// Job type slug => Google employmentType. English slugs and common synonyms always match,
		// so a job type keeps working when the site language (and its translated labels) differ.
		$emp_type_map = array(
			'full-time'  => 'FULL_TIME',
			'fulltime'   => 'FULL_TIME',
			'part-time'  => 'PART_TIME',
			'parttime'   => 'PART_TIME',
			'freelance'  => 'CONTRACTOR',
			'contract'   => 'CONTRACTOR',
			'contractor' => 'CONTRACTOR',
			'temporary'  => 'TEMPORARY',
			'temp'       => 'TEMPORARY',
			'intern'     => 'INTERN',
			'internship' => 'INTERN',
			'volunteer'  => 'VOLUNTEER',
			'per-diem'   => 'PER_DIEM',
			'other'      => 'OTHER',
		);
		foreach ( $default_emp_types as $emp_value => $emp_label ) {
			$emp_type_map[ sanitize_title( $emp_label ) ] = $emp_value;
		}
		/**
		 * Filters the job type slug to Google employmentType map used in the JobPosting schema.
		 *
		 * @param array $emp_type_map Job type slug => employmentType value.
		 */
		$emp_type_map = apply_filters( 'awsm_job_employment_type_map', $emp_type_map );
		if ( taxonomy_exists( 'job-type' ) ) {
			$emp_types = get_the_terms( $post->ID, 'job-type' );
			if ( ! empty( $emp_types ) && ! is_wp_error( $emp_types ) ) {
				$employment = array();
				foreach ( $emp_types as $emp_type ) {
					foreach ( array( $emp_type->slug, sanitize_title( $emp_type->name ) ) as $slug ) {
						if ( isset( $emp_type_map[ $slug ] ) ) {
							$employment[] = $emp_type_map[ $slug ];
							break;
						}
					}
				}
				$employment = array_values( array_unique( $employment ) );
				// Omit employmentType when no job type maps to a Google value; an empty array is invalid.
				if ( ! empty( $employment ) ) {
					$data['employmentType'] = count( $employment ) === 1 ? $employment[0] : $employment;
				}
			}
		}

		if ( taxonomy_exists( 'job-location' ) ) {
			$locations = get_the_terms( $post->ID, 'job-location' );
			if ( ! empty( $locations ) ) {
				$data['jobLocation'] = array();
				foreach ( $locations as $location ) {
					$data['jobLocation'][] = array(
						'@type'   => 'Place',
						'address' => $location->name,
					);
				}
				if ( count( $data['jobLocation'] ) === 1 ) {
					$data['jobLocation'] = $data['jobLocation'][0];
				}
			}
		}
		return apply_filters( 'awsm_job_spec_structured_data', $data );
	}

	public function get_structured_data() {
		global $post;
		if ( $post->post_status === 'expired' ) {
			return;
		}

		$post_id          = $post->ID;
		$data             = array(
			'@context'    => 'http://schema.org/',
			'@type'       => 'JobPosting',
			'title'       => wp_strip_all_tags( get_the_title() ),
			'description' => apply_filters( 'the_content', get_the_content() ),
			'datePosted'  => get_post_time( 'c' ),
		);
		$expiry_on_list   = get_post_meta( $post_id, 'awsm_set_exp_list', true );
		$expiration_date  = get_post_meta( $post_id, 'awsm_job_expiry', true );
		$expiration_stamp = ! empty( $expiration_date ) ? self::get_job_expiry_timestamp( $expiration_date ) : false;
		if ( $expiry_on_list === 'set_listing' && false !== $expiration_stamp ) {
			$data['validThrough'] = gmdate( 'c', $expiration_stamp );
		}
		$company_name = get_option( 'awsm_job_company_name' );
		if ( ! empty( $company_name ) ) {
			$data['hiringOrganization'] = array(
				'@type'  => 'Organization',
				'name'   => $company_name,
				'sameAs' => esc_url( home_url() ),
			);
		}
		$job_spec_data = $this->job_spec_structured_data( $post );
		if ( ! empty( $job_spec_data ) ) {
			$data = array_merge( $data, $job_spec_data );
		}
		return apply_filters( 'awsm_job_structured_data', $data );
	}

	public function display_structured_data() {
		if ( ! is_singular( 'awsm_job_openings' ) || get_option( 'awsm_jobs_enable_job_schema', 'enable' ) !== 'enable' ) {
			return;
		}

		$data = $this->get_structured_data();
		if ( ! empty( $data ) ) {
			printf( '<script type="application/ld+json">%s</script>', wp_json_encode( $data ) );
		}
	}

	/**
	 * Handle author notification emails.
	 *
	 * @since 3.4
	 *
	 */
	public function expiry_notification_handler( $new_status, $old_status, $post ) {
		$expiry_default_options = AWSM_Job_Openings_Form::get_expired_notification_content();
		$enable_expiry          = get_option( 'awsm_jobs_enable_expiry_notification', $expiry_default_options['enable'] );
		if ( $new_status !== 'publish' && $new_status !== $old_status && $post->post_type === 'awsm_job_openings' ) {
			if ( $new_status === 'expired' ) {
				if ( $enable_expiry === 'enable' ) {
					$job_id       = $post->ID;
					$admin_email  = get_option( 'admin_email' );
					$hr_mail      = get_option( 'awsm_hr_email_address' );
					$company_name = get_option( 'awsm_job_company_name' );
					$from         = ( ! empty( $company_name ) ) ? $company_name : get_option( 'blogname' );
					if ( ! class_exists( 'AWSM_Job_Openings_Settings' ) ) {
						require_once AWSM_JOBS_PLUGIN_DIR . '/admin/class-awsm-job-openings-settings.php';
					}
					$default_from_email = AWSM_Job_Openings_Settings::awsm_from_email();
					$from_email         = get_option( 'awsm_jobs_author_from_email_notification', $default_from_email );
					$to                 = get_option( 'awsm_jobs_author_to_notification', $expiry_default_options['to'] );
					$reply_to           = get_option( 'awsm_jobs_author_reply_to_notification', get_option( 'awsm_jobs_reply_to_notification' ) );
					$cc                 = get_option( 'awsm_jobs_author_hr_notification' );
					$subject            = get_option( 'awsm_jobs_author_notification_subject', $expiry_default_options['subject'] );
					$content            = get_option( 'awsm_jobs_author_notification_content', $expiry_default_options['content'] );
					$html_template      = get_option( 'awsm_jobs_notification_author_mail_template' );
					$author_id          = get_post_field( 'post_author', $job_id );
					$author_email       = get_the_author_meta( 'user_email', $author_id );
					$job_expiry         = get_post_meta( $job_id, 'awsm_job_expiry', true );

					$tags = $this->get_mail_generic_template_tags(
						array(
							'admin_email'        => $admin_email,
							'hr_email'           => $hr_mail,
							'company_name'       => $company_name,
							'job_id'             => $job_id,
							'default_from_email' => $default_from_email,
						)
					);

					if ( class_exists( 'AWSM_Job_Openings_Pro_Pack' ) ) {
						$awsm_filters = get_option( 'awsm_jobs_filter' );
						if ( ! empty( $awsm_filters ) ) {
							$spec_keys = wp_list_pluck( $awsm_filters, 'taxonomy' );
							foreach ( $spec_keys as $spec_key ) {
								$tag          = '{' . $spec_key . '}';
								$tags[ $tag ] = '';
								$spec_terms   = wp_get_post_terms( $job_id, $spec_key );
								if ( ! is_wp_error( $spec_terms ) && is_array( $spec_terms ) ) {
									$labels = wp_list_pluck( $spec_terms, 'name' );
									if ( ! empty( $labels ) ) {
										$tags[ $tag ] = implode( ', ', $labels ); // if there are multiple specifications, then it will be separated by a comma.
									}
								}
							}
						}
					}

					$job_title        = esc_html( get_the_title( $job_id ) );
					$tag_names        = array_keys( $tags );
					$tag_values       = array_values( $tags );
					$email_tag_names  = array( '{admin-email}', '{hr-email}', '{author-email}', '{job-id}', '{job-expiry}', '{job-title}', '{default-from-email}' );
					$email_tag_values = array( $admin_email, $hr_mail, $author_email, $job_id, $job_expiry, $job_title, $default_from_email );

					if ( ! empty( $subject ) && ! empty( $content ) ) {
						$subject    = str_replace( $tag_names, $tag_values, $subject );
						$from_email = str_replace( $email_tag_names, $email_tag_values, $from_email );
						$to         = str_replace( $email_tag_names, $email_tag_values, $to );
						$reply_to   = str_replace( $email_tag_names, $email_tag_values, $reply_to );
						$cc         = str_replace( $email_tag_names, $email_tag_values, $cc );
						$subject    = str_replace( $email_tag_names, $email_tag_values, $subject );
						$content    = str_replace( $email_tag_names, $email_tag_values, $content );

						/**
						 * Filters the author notification mail headers.
						 *
						 * @since 3.4
						 *
						 * @param array $headers Additional headers.
						 */
						$headers = apply_filters(
							'awsm_jobs_expiry_notification_mail_headers',
							array(
								'content_type' => 'Content-Type: text/html; charset=UTF-8',
								'from'         => sprintf( 'From: %1$s <%2$s>', $from, $from_email ),
								'reply_to'     => 'Reply-To: ' . $reply_to,
								'cc'           => 'Cc: ' . $cc,
							)
						);

						$reply_to = trim( str_replace( 'Reply-To:', '', $headers['reply_to'] ) );
						if ( empty( $reply_to ) ) {
							unset( $headers['reply_to'] );
						}

						$mail_cc = trim( str_replace( 'Cc:', '', $headers['cc'] ) );
						if ( empty( $mail_cc ) ) {
							unset( $headers['cc'] );
						}

						$mail_content = nl2br( AWSM_Job_Openings_Mail_Customizer::sanitize_content( $content ) );
						if ( $html_template === 'enable' ) {
							// Header mail template.
							ob_start();
							include self::get_template_path( 'header.php', 'mail' );
							$header_template  = ob_get_clean();
							$header_template .= '<div style="padding: 0 15px; font-size: 16px; max-width: 512px; margin: 0 auto; overflow-wrap: anywhere; word-break: break-word;">';

							// Footer mail template.
							ob_start();
							include self::get_template_path( 'footer.php', 'mail' );
							$footer_template = ob_get_clean();
							$footer_template = '</div>' . $footer_template;

							$template = $header_template . $mail_content . $footer_template;

							/**
							 * Filters the author notification mail template.
							 *
							 * @since 3.4
							 *
							 * @param string $template Mail template.
							 * @param array $template_data Mail template data.
							 */
							$mail_content = apply_filters(
								'awsm_jobs_expiry_notification_mail_template',
								$template,
								array(
									'header' => $header_template,
									'main'   => $mail_content,
									'footer' => $footer_template,
								)
							);
						} else {
							// Basic mail template.
							ob_start();
							include self::get_template_path( 'basic.php', 'mail' );
							$basic_template = ob_get_clean();
							$mail_content   = str_replace( '{mail-content}', $mail_content, $basic_template );
						}

						$tag_names[]  = '{mail-subject}';
						$tag_values[] = $subject;
						$mail_content = str_replace( $tag_names, $tag_values, $mail_content );

						// Now, send the mail.
						$is_mail_send = wp_mail( $to, $subject, $mail_content, array_values( $headers ) );

					}
				}
			}
		}
	}

	public function display_job_post_states( $post_states, $post ) {
		if ( is_array( $post_states ) && $post->post_type === 'awsm_job_openings' && $post->post_status === 'expired' ) {
			$post_states['awsm-jobs-expired'] = sprintf( '<span class="awsm-jobs-expired-post-state">%s</span>', esc_html__( 'Expired', 'wp-job-openings' ) );
		}
		return $post_states;
	}

	public function awsm_job_version_compatibility_notices() {
		if ( ! class_exists( 'AWSM_Job_Openings_Pro_Form' ) ) {
			return;
		}

		if ( ! current_user_can( 'update_plugins' ) ) {
			return;
		}
		$update_buttons_pro = '';
		if ( ! function_exists( 'awsm_jobs_is_new_captcha_enabled' ) || ! awsm_jobs_is_new_captcha_enabled() ) {
			$link_action_free_update = esc_html__( 'Update Now', 'wp-job-openings' );
			$action_url_free_update  = wp_nonce_url( self_admin_url( 'update.php?action=upgrade-plugin&plugin=' . AWSM_JOBS_PRO_PLUGIN_BASENAME ), 'upgrade-plugin_' . AWSM_JOBS_PRO_PLUGIN_BASENAME );
			$update_buttons_pro     .= sprintf( '<a href="%2$s" class="button update-now">%1$s</a>', esc_html( $link_action_free_update ), esc_url( $action_url_free_update ) );
			?>
			<div class="notice notice-warning is-dismissible">
				<p><strong><?php esc_html_e( 'HireZoot Pro - Update Required', 'wp-job-openings' ); ?></strong></p>
				<p><?php esc_html_e( 'Please update HireZoot Pro Pack to the latest versions to get new features and improvements.', 'wp-job-openings' ); ?>
				<?php
				if ( ! empty( $update_buttons_pro ) ) :
					echo wp_kses_post( $update_buttons_pro );
				endif;
				?>
				</p>
			</div>
			<?php
		}
	}

	/**
	 * Force-deactivate Docs Viewer add-on if active and store a flag.
	 * Hooked to admin_init.
	 */
	public function handle_docs_viewer_conflict() {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return;
		}

		$docs_viewer = 'docs-viewer-add-on-for-wp-job-openings/docs-viewer.php';

		if ( is_plugin_active( $docs_viewer ) ) {
			deactivate_plugins( $docs_viewer );
			update_option( 'awsm_docs_viewer_deactivated', 1 );
		}
	}

	/**
	 * Block reactivation of the Docs Viewer add-on.
	 * Hooked to pre_activate_plugin — returning WP_Error aborts activation cleanly.
	 *
	 * @param  string $plugin  Plugin basename being activated.
	 * @return void|WP_Error
	 */
	public function block_docs_viewer_activation( $plugin ) {
		$docs_viewer = 'docs-viewer-add-on-for-wp-job-openings/docs-viewer.php';

		if ( $plugin !== $docs_viewer ) {
			return;
		}

		return new WP_Error(
			'awsm_docs_viewer_blocked',
			__( '"Docs Viewer Add-On for HireZoot" is no longer required. Resume preview is now built into HireZoot. You can safely delete this add-on.', 'wp-job-openings' )
		);
	}

	/**
	 * Show a one-time admin notice after force-deactivation,
	 * and a persistent warning on the plugins screen if the add-on is still installed.
	 * Hooked to admin_notices.
	 */
	public function docs_viewer_admin_notices() {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return;
		}

		$docs_viewer = 'docs-viewer-add-on-for-wp-job-openings/docs-viewer.php';

		// One-time notice shown immediately after forced deactivation.
		if ( get_option( 'awsm_docs_viewer_deactivated' ) ) {
			delete_option( 'awsm_docs_viewer_deactivated' );
			?>
			<div class="notice notice-warning is-dismissible">
				<p>
					<?php
					printf(
						/* translators: %s: add-on plugin name */
						esc_html__( '"%s" has been automatically deactivated. Its functionality is now built into HireZoot. You can safely delete it.', 'wp-job-openings' ),
						'<strong>Docs Viewer Add-On for WP Job Openings</strong>'
					);
					?>
				</p>
			</div>
			<?php
		}

		// Persistent notice on the plugins screen while the add-on is still installed.
		$screen = get_current_screen();
		if (
			$screen instanceof WP_Screen &&
			$screen->id === 'plugins' &&
			file_exists( WP_PLUGIN_DIR . '/' . $docs_viewer )
		) {
			?>
			<div class="notice notice-info">
				<p>
					<?php
					printf(
						/* translators: %s: add-on plugin name */
						esc_html__( 'You can delete "%s" — its functionality is now included in HireZoot.', 'wp-job-openings' ),
						'<strong>Docs Viewer Add-On for WP Job Openings</strong>'
					);
					?>
				</p>
			</div>
			<?php
		}
	}
}

$awsm_job_openings = AWSM_Job_Openings::init();

// activation
register_activation_hook( __FILE__, array( $awsm_job_openings, 'activate' ) );

// deactivation
register_deactivation_hook( __FILE__, array( $awsm_job_openings, 'deactivate' ) );
