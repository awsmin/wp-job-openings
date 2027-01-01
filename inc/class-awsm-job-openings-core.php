<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class AWSM_Job_Openings_Core {
	private static $instance = null;

	/**
	 * Bump to grant capabilities added to get_caps() or add_custom_role() to existing installs.
	 */
	const ROLES_VERSION = 1;

	const ROLES_VERSION_OPTION = 'awsm_jobs_roles_version';

	public function __construct() {
		add_action( 'init', array( $this, 'register_post_types' ), 5 );

		// Hide application files (resumes) from the media library. See hide_application_attachments().
		add_action( 'pre_get_posts', array( $this, 'list_attachments' ), 100 );
		add_filter( 'ajax_query_attachments_args', array( $this, 'grid_attachments' ), 100 );
		add_filter( 'posts_where', array( $this, 'application_attachments_where' ), 10, 2 );

		// Hide application files from the REST media endpoint, including resumes orphaned by older versions.
		add_filter( 'rest_attachment_query', array( $this, 'rest_attachments_query' ), 100 );
		add_filter( 'rest_request_before_callbacks', array( $this, 'rest_application_attachment_access' ), 10, 3 );

		// Application ownership follows the job's author, not the applicant. Priority 5 so the
		// restrictions below and in add-ons (priority 10) still apply on top of it.
		add_filter( 'map_meta_cap', array( $this, 'application_owner_meta_cap' ), 5, 4 );

		// Restrict read access to application attachments (resumes).
		add_filter( 'map_meta_cap', array( $this, 'application_attachment_meta_cap' ), 10, 4 );
		add_filter( 'oembed_response_data', array( $this, 'application_attachment_oembed_data' ), 10, 2 );

		add_filter( 'post_updated_messages', array( $this, 'job_updated_messages' ) );
		add_filter( 'bulk_post_updated_messages', array( $this, 'jobs_bulk_updated_messages' ), 10, 2 );
		// Login redirect for HR user.
		add_filter( 'login_redirect', array( $this, 'login_redirect' ), 10, 3 );

		// WooCommerce - Allow the backend access for users with HR Role.
		add_filter( 'woocommerce_disable_admin_bar', array( $this, 'woocommerce_disable_backend_access' ) );
		add_filter( 'woocommerce_prevent_admin_access', array( $this, 'woocommerce_disable_backend_access' ) );
		add_filter( 'enter_title_here', array( $this, 'change_add_title_for_awsm_job_openings' ), 10, 2 );

		// Hiring Panelist - view-only access to applications.
		add_filter( 'map_meta_cap', array( $this, 'restrict_hiring_panelist_application_caps' ), 10, 4 );
		add_filter( 'user_has_cap', array( $this, 'revoke_inactive_hiring_panelist_caps' ), 10, 4 );

		// Users who can't manage others' applications see only those to their own jobs in the
		// admin Applications list and its status counts.
		add_action( 'parse_query', array( $this, 'scope_applications_by_job_author' ) );
		add_filter( 'wp_count_posts', array( $this, 'scope_application_counts_by_job_author' ), 10, 2 );
	}

	public static function init() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Decides who "owns" an application by the author of the job it was submitted to.
	 *
	 * Core's map_meta_cap() treats the application's own post_author as the owner. A
	 * logged-in applicant becomes that author (wp_insert_post() defaults to the current
	 * user), so an Author who applied to any job could edit their own application as a
	 * recruiter: change the applicant email, change status (sending template mails),
	 * send company-branded mail and add notes. This mirrors core's edit_post/delete_post
	 * mapping with the job author as the owner instead, so a user without
	 * edit_others_applications manages only applications to jobs they posted.
	 *
	 * @param string[] $caps    Primitive capabilities required.
	 * @param string   $cap     Capability being checked.
	 * @param int      $user_id User ID.
	 * @param array    $args    Additional arguments, the post ID first.
	 * @return string[]
	 */
	public function application_owner_meta_cap( $caps, $cap, $user_id, $args ) {
		if ( ! in_array( $cap, array( 'edit_post', 'delete_post' ), true ) || empty( $args[0] ) ) {
			return $caps;
		}
		if ( in_array( 'do_not_allow', (array) $caps, true ) ) {
			return $caps;
		}

		$post = get_post( $args[0] );
		if ( ! $post || $post->post_type !== 'awsm_job_application' ) {
			return $caps;
		}
		$post_type_cap = get_post_type_object( $post->post_type )->cap;

		$status = $post->post_status;
		if ( $status === 'trash' ) {
			$trashed_status = get_post_meta( $post->ID, '_wp_trash_meta_status', true );
			if ( $trashed_status ) {
				$status = $trashed_status;
			}
		}

		$job_id    = (int) $post->post_parent;
		$job_owner = ( $job_id && get_post_type( $job_id ) === 'awsm_job_openings' ) ? (int) get_post_field( 'post_author', $job_id ) : 0;
		$action    = $cap === 'edit_post' ? 'edit' : 'delete';

		if ( $job_owner && $job_owner === (int) $user_id ) {
			$owner_cap = in_array( $status, array( 'publish', 'future' ), true ) ? "{$action}_published_posts" : "{$action}_posts";
			return array( $post_type_cap->$owner_cap );
		}

		$caps = array( $post_type_cap->{"{$action}_others_posts"} );
		if ( in_array( $status, array( 'publish', 'future' ), true ) ) {
			$caps[] = $post_type_cap->{"{$action}_published_posts"};
		} elseif ( $status === 'private' ) {
			$caps[] = $post_type_cap->{"{$action}_private_posts"};
		}
		return $caps;
	}

	/**
	 * Hiring Panelists can view applications but never update, publish or delete them.
	 *
	 * The role still needs 'edit_post' to open the application screen (post.php checks it
	 * for viewing as well as saving), so 'edit_post' is only denied for a non-AJAX POST,
	 * i.e. the application being saved. AJAX edits are checked by their own handlers.
	 *
	 * @param string[] $caps    Primitive capabilities required.
	 * @param string   $cap     Capability being checked.
	 * @param int      $user_id User ID.
	 * @param array    $args    Additional arguments, the post ID first.
	 * @return string[]
	 */
	public function restrict_hiring_panelist_application_caps( $caps, $cap, $user_id, $args ) {
		if ( ! in_array( $cap, array( 'edit_post', 'publish_post', 'delete_post' ), true ) || empty( $args[0] ) ) {
			return $caps;
		}

		if ( get_post_type( $args[0] ) !== 'awsm_job_application' ) {
			return $caps;
		}

		$user = get_userdata( $user_id );
		if ( ! $user || ! in_array( 'hiring_panelist', (array) $user->roles, true ) ) {
			return $caps;
		}

		if ( 'edit_post' === $cap ) {
			$is_save = isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'] && ! wp_doing_ajax();
			if ( ! $is_save ) {
				return $caps;
			}
		}

		return array( 'do_not_allow' );
	}

	/**
	 * The 'hiring_panelist' role belongs to the Interviews add-on, which scopes a panelist to the
	 * applications they are assigned to. Without that add-on the scoping is gone, so any
	 * capabilities still stored on the role (older add-on versions stored application caps on it
	 * and left them there on deactivation) would give every panelist access to every application,
	 * resume and export. Unless the add-on reports itself as active through the
	 * 'awsm_jobs_hiring_panelist_enabled' filter, this drops every capability that comes only from
	 * the role, keeping 'read'. Capabilities from the user's other roles, or granted to the user
	 * directly, are kept.
	 *
	 * @param bool[]   $allcaps All capabilities of the user.
	 * @param string[] $caps    Primitive capabilities being checked.
	 * @param array    $args    Requested capability and its arguments.
	 * @param WP_User  $user    The user.
	 * @return bool[]
	 */
	public function revoke_inactive_hiring_panelist_caps( $allcaps, $caps, $args, $user ) {
		if ( ! $user instanceof WP_User || ! in_array( 'hiring_panelist', (array) $user->roles, true ) ) {
			return $allcaps;
		}

		/**
		 * Whether the add-on that manages the 'hiring_panelist' role is active.
		 *
		 * @since 4.3.4
		 *
		 * @param bool $enabled Default false.
		 */
		if ( apply_filters( 'awsm_jobs_hiring_panelist_enabled', false ) ) {
			return $allcaps;
		}

		$panelist_role = get_role( 'hiring_panelist' );
		if ( ! $panelist_role ) {
			return $allcaps;
		}

		$kept_caps = array();
		foreach ( (array) $user->roles as $role_name ) {
			if ( 'hiring_panelist' === $role_name ) {
				continue;
			}
			$role = get_role( $role_name );
			if ( $role ) {
				$kept_caps = array_merge( $kept_caps, array_filter( $role->capabilities ) );
			}
		}
		foreach ( (array) $user->caps as $cap => $grant ) {
			if ( ! wp_roles()->is_role( $cap ) ) {
				$kept_caps[ $cap ] = $grant;
			}
		}

		foreach ( array_keys( $panelist_role->capabilities ) as $cap ) {
			if ( 'read' !== $cap && ! isset( $kept_caps[ $cap ] ) ) {
				unset( $allcaps[ $cap ] );
			}
		}

		return $allcaps;
	}

	public function register() {
		$this->unregister_awsm_job_openings_post_type();
		$this->register_post_types();
		$this->maybe_setup_roles();
		$this->create_upload_directory();
	}

	/**
	 * Roles and capabilities are left untouched on deactivation: removing them here and granting the
	 * defaults again on activation reset every change a site owner (or an add-on) made to the roles.
	 * The opt-in uninstall removes them.
	 */
	public function unregister() {
		$this->unregister_awsm_job_openings_post_type();
	}

	/**
	 * Grant the default capabilities and create the 'hr' role once per roles version, so that
	 * reactivating the plugin does not undo capabilities a site owner removed.
	 */
	public function maybe_setup_roles() {
		if ( intval( get_option( self::ROLES_VERSION_OPTION ) ) >= self::ROLES_VERSION ) {
			return;
		}
		$this->manage_default_roles_caps();
		$this->add_custom_role();
		update_option( self::ROLES_VERSION_OPTION, self::ROLES_VERSION );
	}

	/**
	 * Installs set up before the roles version existed already had their roles configured on an
	 * earlier activation: record the version without granting the defaults again. If the plugin's
	 * capabilities are missing (it was never activated, or an older version's deactivation removed
	 * them), set the roles up instead.
	 */
	public function maybe_migrate_roles_version() {
		if ( get_option( self::ROLES_VERSION_OPTION ) !== false ) {
			return;
		}
		$administrator = get_role( 'administrator' );
		if ( $administrator && $administrator->has_cap( 'manage_awsm_jobs' ) ) {
			update_option( self::ROLES_VERSION_OPTION, self::ROLES_VERSION );
			return;
		}
		$this->maybe_setup_roles();
	}

	public function register_post_types() {

		if ( post_type_exists( 'awsm_job_openings' ) ) {
			return;
		}

		$labels = array(
			'name'                     => __( 'Job Openings', 'wp-job-openings' ),
			'singular_name'            => __( 'Job', 'wp-job-openings' ),
			'add_new'                  => __( 'New Opening', 'wp-job-openings' ),
			'add_new_item'             => __( 'Add New Job', 'wp-job-openings' ),
			'edit_item'                => __( 'Edit Job', 'wp-job-openings' ),
			'new_item'                 => __( 'New job', 'wp-job-openings' ),
			'search_items'             => __( 'Search Jobs', 'wp-job-openings' ),
			'not_found'                => __( 'No Jobs found', 'wp-job-openings' ),
			'not_found_in_trash'       => __( 'No Jobs found in Trash', 'wp-job-openings' ),
			'parent_item_colon'        => __( 'Parent Job :', 'wp-job-openings' ),
			'menu_name'                => __( 'Job Openings', 'wp-job-openings' ),
			'view_item'                => __( 'View Job listing', 'wp-job-openings' ),
			'view_items'               => __( 'View Job listings', 'wp-job-openings' ),
			'item_published'           => __( 'Job listing published.', 'wp-job-openings' ),
			'item_published_privately' => __( 'Job listing published privately.', 'wp-job-openings' ),
			'item_reverted_to_draft'   => __( 'Job listing reverted to draft.', 'wp-job-openings' ),
			'item_scheduled'           => __( 'Job listing scheduled.', 'wp-job-openings' ),
			'item_updated'             => __( 'Job listing updated.', 'wp-job-openings' ),
		);

		$has_archive            = get_option( 'awsm_jobs_disable_archive_page' ) !== 'disable' ? true : false;
		$with_front             = get_option( 'awsm_jobs_remove_permalink_front_base' ) !== 'remove' ? true : false;
		$supports               = array( 'title', 'editor', 'excerpt', 'author', 'custom-fields', 'publicize' );
		$featured_image_support = get_option( 'awsm_jobs_enable_featured_image' );
		if ( $featured_image_support === 'enable' ) {
			$supports[] = 'thumbnail';
		}

		/**
		 * Filters 'awsm_job_openings' post type arguments.
		 *
		 * @since 1.4
		 *
		 * @param array $args arguments.
		 */
		$args = apply_filters(
			'awsm_job_openings_args',
			array(
				'has_archive'     => $has_archive,
				'labels'          => $labels,
				'hierarchical'    => false,
				'map_meta_cap'    => true,
				'taxonomies'      => array(),
				'public'          => true,
				'show_ui'         => true,
				'show_in_rest'    => true,
				'show_in_menu'    => true,
				'rewrite'         => array(
					'slug'       => get_option( 'awsm_permalink_slug', 'jobs' ),
					'with_front' => $with_front,
				),
				'capability_type' => 'job',
				'menu_icon'       => esc_url( AWSM_JOBS_PLUGIN_URL . '/assets/img/hirezoot-icon.svg' ),
				'supports'        => $supports,
			)
		);

		register_post_type( 'awsm_job_openings', $args );

		// 'editor' support implies 'autosave' support in core; remove it explicitly.
		remove_post_type_support( 'awsm_job_openings', 'autosave' );

		if ( post_type_exists( 'awsm_job_application' ) ) {
			return;
		}

		$labels = array(
			'name'               => __( 'Applications', 'wp-job-openings' ),
			'singular_name'      => __( 'Application', 'wp-job-openings' ),
			'menu_name'          => __( 'Applications', 'wp-job-openings' ),
			'edit_item'          => __( 'Applications', 'wp-job-openings' ),
			'search_items'       => __( 'Search Applications', 'wp-job-openings' ),
			'not_found'          => __( 'No Applications found', 'wp-job-openings' ),
			'not_found_in_trash' => __( 'No Applications found in Trash', 'wp-job-openings' ),
			// The unread count is added to the menu by AWSM_Job_Openings_Info::applications_menu_count(): post types
			// are registered on every request, front end included, so nothing is counted here.
			'all_items'          => __( 'Applications', 'wp-job-openings' ),
		);

		/**
		 * Filters 'awsm_job_application' post type arguments.
		 *
		 * @since 1.4
		 *
		 * @param array $args arguments.
		 */
		$args = apply_filters(
			'awsm_job_application_args',
			array(
				'labels'          => $labels,
				'public'          => false,
				'show_ui'         => true,
				'map_meta_cap'    => true,
				'show_in_menu'    => 'edit.php?post_type=awsm_job_openings',
				'capability_type' => 'application',
				'capabilities'    => array(
					'create_posts' => 'do_not_allow',
				),
				'supports'        => false,
				'rewrite'         => false,
			)
		);

		register_post_type( 'awsm_job_application', $args );
	}

	/**
	 * IDs of the jobs a user posted, in every status: expired jobs are left out of WP_Query's 'any'.
	 *
	 * @param int $user_id User ID.
	 * @return int[]
	 */
	public static function get_owned_job_ids( $user_id ) {
		global $wpdb;
		if ( ! $user_id ) {
			return array();
		}
		$job_ids = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT ID FROM {$wpdb->posts} WHERE post_type = 'awsm_job_openings' AND post_author = %d",
				$user_id
			)
		);
		return array_map( 'intval', $job_ids );
	}

	/**
	 * Limit the admin Applications list to applications for the current user's own jobs, unless
	 * they can manage others' applications.
	 *
	 * Core limits a list table by the post's own author, but an application belongs to the author
	 * of its job (see application_owner_meta_cap()), so without this every application is listed.
	 *
	 * @param WP_Query $query Query instance.
	 */
	public function scope_applications_by_job_author( $query ) {
		global $pagenow;
		if ( ! is_admin() || $pagenow !== 'edit.php' || ! $query->is_main_query() || $query->get( 'post_type' ) !== 'awsm_job_application' ) {
			return;
		}
		if ( current_user_can( 'edit_others_applications' ) ) {
			return;
		}
		$job_ids = self::get_owned_job_ids( get_current_user_id() );
		// An empty post_parent__in is ignored; 0 matches no application, so no jobs means an empty list.
		$query->set( 'post_parent__in', ! empty( $job_ids ) ? $job_ids : array( 0 ) );

		// Core adds its own author condition for a user who is the author of an application (older
		// applications sent while logged in). It would hide the applications to their jobs.
		$query->set( 'author', '' );
		$query->set( 'author__in', array() );
		$query->set( 'author_name', '' );
	}

	/**
	 * Make the application counts by status (e.g. the All / New / Trash links) match the list
	 * limited by scope_applications_by_job_author().
	 *
	 * Only on admin pages: the counts are also read when an application is submitted, for the
	 * site-wide total behind the plugin rating notice (AWSM_Job_Openings::plugin_rating_check()).
	 *
	 * @param stdClass $counts Post counts by status.
	 * @param string   $type   Post type.
	 * @return stdClass
	 */
	public function scope_application_counts_by_job_author( $counts, $type ) {
		if ( $type !== 'awsm_job_application' || ! is_admin() || wp_doing_ajax() || wp_doing_cron() ) {
			return $counts;
		}
		if ( ! is_user_logged_in() || current_user_can( 'edit_others_applications' ) ) {
			return $counts;
		}

		global $wpdb;
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT a.post_status, COUNT( * ) AS total
				FROM {$wpdb->posts} a
				INNER JOIN {$wpdb->posts} j ON a.post_parent = j.ID AND j.post_type = 'awsm_job_openings'
				WHERE a.post_type = 'awsm_job_application' AND j.post_author = %d
				GROUP BY a.post_status",
				get_current_user_id()
			)
		);

		$scoped = (object) array_fill_keys( array_keys( get_object_vars( $counts ) ), 0 );
		foreach ( $rows as $row ) {
			$scoped->{$row->post_status} = (int) $row->total;
		}
		return $scoped;
	}

	public static function get_unviewed_applications_count() {
		global $wpdb;

		// When no user is logged in (e.g. cron/email digest), use full counts.
		$no_user = 0 === get_current_user_id();
		if ( ! $no_user && ! current_user_can( 'edit_applications' ) ) {
			return 0;
		}

		$author_join  = '';
		$author_where = '';

		if ( ! $no_user && ! current_user_can( 'edit_others_applications' ) ) {
			// Limit to unread applications for jobs owned by the current user.
			$author_join  = " INNER JOIN {$wpdb->posts} j ON p.post_parent = j.ID AND j.post_type = 'awsm_job_openings'";
			$author_where = $wpdb->prepare( ' AND j.post_author = %d', get_current_user_id() );
		}

		// Only count applications explicitly marked as unread ('0').
		// Old applications without this meta (NULL) are treated as viewed — not counted.
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$count = $wpdb->get_var(
			$wpdb->prepare(
				"SELECT COUNT(DISTINCT p.ID)
				FROM {$wpdb->posts} p
				INNER JOIN {$wpdb->postmeta} pm
					ON pm.post_id = p.ID
					AND pm.meta_key = %s
					AND pm.meta_value = %s
				{$author_join}
				WHERE p.post_type = %s
				AND p.post_status = %s
				{$author_where}",
				'awsm_application_viewed',
				'0',
				'awsm_job_application',
				'publish'
			)
		);
		// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		return apply_filters( 'awsm_unviewed_applications_count', (int) $count );
	}

	private function get_caps() {
		$caps = array(
			'level_1' => array(
				'edit_jobs'           => true,
				'delete_jobs'         => true,
				'edit_applications'   => true,
				'delete_applications' => true,
			),
			'level_2' => array(
				'edit_published_jobs'           => true,
				'delete_published_jobs'         => true,
				'publish_jobs'                  => true,
				'edit_published_applications'   => true,
				'delete_published_applications' => true,
				'publish_applications'          => true,
			),
			'level_3' => array(
				'edit_others_jobs'            => true,
				'read_private_jobs'           => true,
				'delete_private_jobs'         => true,
				'delete_others_jobs'          => true,
				'edit_private_jobs'           => true,
				'edit_others_applications'    => true,
				'read_private_applications'   => true,
				'delete_private_applications' => true,
				'delete_others_applications'  => true,
				'edit_private_applications'   => true,
			),
			'level_4' => array(
				'manage_awsm_jobs' => true,
			),
		);
		return $caps;
	}

	private function manage_default_roles_caps() {
		$caps      = $this->get_caps();
		$role_caps = array(
			'administrator' => array_merge( $caps['level_1'], $caps['level_2'], $caps['level_3'], $caps['level_4'] ),
			'editor'        => array_merge( $caps['level_1'], $caps['level_2'], $caps['level_3'] ),
			'author'        => array_merge( $caps['level_1'], $caps['level_2'] ),
			// 'contributor'   => $caps['level_1'],
		);
		foreach ( $role_caps as $slug => $current_caps ) {
			$role = get_role( $slug );
			if ( $role ) {
				foreach ( $current_caps as $current_cap => $value ) {
					$role->add_cap( $current_cap );
				}
			}
		}
	}

	private function add_custom_role() {
		$caps                    = $this->get_caps();
		$hr_caps                 = array_merge( $caps['level_1'], $caps['level_2'], $caps['level_3'], $caps['level_4'] );
		$hr_caps['read']         = true;
		$hr_caps['upload_files'] = true;
		add_role( 'hr', __( 'HR', 'wp-job-openings' ), $hr_caps );
	}

	public function unregister_awsm_job_openings_post_type() {
		global $wp_post_types;
		if ( isset( $wp_post_types['awsm_job_openings'] ) ) {
			unset( $wp_post_types['awsm_job_openings'] );
			return true;
		}
		return false;
	}

	private function create_upload_directory() {
		$upload_dir = wp_upload_dir();
		$base_dir   = trailingslashit( $upload_dir['basedir'] );
		$upload_dir = $base_dir . AWSM_JOBS_UPLOAD_DIR_NAME;
		$files      = array(
			array(
				'name'    => 'index.html',
				'content' => '',
			),
			array(
				'name'    => '.htaccess',
				'content' => 'Options -Indexes',
			),
		);
		if ( wp_mkdir_p( $upload_dir ) ) {
			foreach ( $files as $file ) {
				$current_file = trailingslashit( $upload_dir ) . $file['name'];
				if ( ! file_exists( $current_file ) ) {
					$handle = @fopen( $current_file, 'w' );
					if ( $handle ) {
						fwrite( $handle, $file['content'] );
						fclose( $handle );
					}
				}
			}
		}
	}

	public static function get_attachments_meta_query( $meta_query ) {
		$query = array(
			'relation' => 'OR',
			array(
				'key'     => '_wp_attached_file',
				'compare' => 'NOT EXISTS',
			),
			array(
				'key'     => '_wp_attached_file',
				'compare' => 'NOT LIKE',
				'value'   => AWSM_JOBS_UPLOAD_DIR_NAME,
			),
		);

		if ( is_array( $meta_query ) && ! empty( $meta_query ) ) {
			$meta_query[] = $query;
		} else {
			$meta_query = array( $query );
		}
		return $meta_query;
	}

	/**
	 * Whether application files should be left out of the current user's media library.
	 *
	 * With secure uploads on they are hidden from everyone. Otherwise they are hidden from every user who
	 * cannot manage other users' applications: the media library lists every attachment to anyone with
	 * 'upload_files' (Author and above) and never checks 'read_post', so without this an Author could list
	 * every resume with the applicant's name and file URL.
	 *
	 * @return bool
	 */
	public static function hide_application_attachments() {
		if ( get_option( 'awsm_hide_uploaded_files' ) === 'hide_files' ) {
			return true;
		}
		return ! current_user_can( 'edit_others_applications' );
	}

	public function list_attachments( $query ) {
		if ( is_admin() && $query->is_main_query() ) {
			$screen = get_current_screen();
			if ( ! empty( $screen ) && $screen->id === 'upload' && $screen->post_type === 'attachment' && self::hide_application_attachments() ) {
				$meta_query = $query->get( 'meta_query' );
				$query->set( 'meta_query', self::get_attachments_meta_query( $meta_query ) );
				$query->set( 'awsm_exclude_applications', true );
			}
		}
	}

	public function grid_attachments( $query ) {
		if ( is_admin() && self::hide_application_attachments() ) {
			$meta_query                         = isset( $query['meta_query'] ) ? $query['meta_query'] : array();
			$query['meta_query']                = self::get_attachments_meta_query( $meta_query );
			$query['awsm_exclude_applications'] = true;
		}
		return $query;
	}

	/**
	 * Leave application files out of the REST media collection (/wp/v2/media).
	 *
	 * The REST controller lets anyone read an 'inherit' attachment whose parent is readable. When an
	 * application is deleted, core moves its remaining attachments to the job, so a resume orphaned by
	 * an older version is listed publicly with the applicant's name and file URL. Such files still sit
	 * in the plugin's upload directory, which the meta query matches.
	 *
	 * @param array $args WP_Query arguments.
	 * @return array
	 */
	public function rest_attachments_query( $args ) {
		if ( self::hide_application_attachments() ) {
			$meta_query                        = isset( $args['meta_query'] ) ? $args['meta_query'] : array();
			$args['meta_query']                = self::get_attachments_meta_query( $meta_query );
			$args['awsm_exclude_applications'] = true;
		}
		return $args;
	}

	/**
	 * Deny single-item REST requests (/wp/v2/media/<id> and its sub-routes) for an application file the
	 * current user cannot read, with the same 404 core returns for a missing item.
	 *
	 * @param WP_REST_Response|WP_HTTP_Response|WP_Error|mixed $response Result to send, if any.
	 * @param array                                            $handler  Route handler.
	 * @param WP_REST_Request                                  $request  Request.
	 * @return WP_REST_Response|WP_HTTP_Response|WP_Error|mixed
	 */
	public function rest_application_attachment_access( $response, $handler, $request ) {
		if ( is_wp_error( $response ) || ! preg_match( '#^/wp/v2/media/(\d+)(?:/|$)#', $request->get_route(), $matches ) ) {
			return $response;
		}
		$attachment_id = absint( $matches[1] );
		if ( self::is_application_attachment( $attachment_id ) && ! current_user_can( 'read_post', $attachment_id ) ) {
			return new WP_Error( 'rest_post_invalid_id', __( 'Invalid post ID.', 'default' ), array( 'status' => 404 ) );
		}
		return $response;
	}

	/**
	 * Exclude attachments whose parent is an application, wherever the file is stored. The meta query
	 * above only matches files in the plugin's upload directory.
	 */
	public function application_attachments_where( $where, $query ) {
		if ( $query->get( 'awsm_exclude_applications' ) ) {
			global $wpdb;
			$where .= $wpdb->prepare( " AND {$wpdb->posts}.post_parent NOT IN ( SELECT awsm_app.ID FROM {$wpdb->posts} AS awsm_app WHERE awsm_app.post_type = %s )", 'awsm_job_application' );
		}
		return $where;
	}

	public static function is_application_attachment( $attachment_id ) {
		if ( get_post_type( $attachment_id ) !== 'attachment' ) {
			return false;
		}
		if ( get_post_type( wp_get_post_parent_id( $attachment_id ) ) === 'awsm_job_application' ) {
			return true;
		}
		// Orphaned resume files are still identified by the upload directory.
		$file = get_post_meta( $attachment_id, '_wp_attached_file', true );
		return is_string( $file ) && strpos( $file, AWSM_JOBS_UPLOAD_DIR_NAME . '/' ) === 0;
	}

	/**
	 * Whether an attachment's file is physically stored inside the plugin's own upload
	 * directory (uploads/awsm-job-openings/).
	 *
	 * Unlike is_application_attachment(), this does not trust the attachment's parent post,
	 * which any user able to edit the media item can change via the REST API. The file's
	 * location on disk cannot be changed by reparenting, so this is safe to gate a download on.
	 *
	 * @param int $attachment_id Attachment ID.
	 * @return bool
	 */
	public static function is_stored_in_application_upload_dir( $attachment_id ) {
		if ( get_post_type( $attachment_id ) !== 'attachment' ) {
			return false;
		}
		$file = get_attached_file( $attachment_id );
		if ( ! is_string( $file ) || $file === '' ) {
			return false;
		}
		$real_file = realpath( $file );
		if ( $real_file === false ) {
			return false;
		}
		$upload_dir = wp_get_upload_dir();
		if ( empty( $upload_dir['basedir'] ) ) {
			return false;
		}
		$base_dir = realpath( $upload_dir['basedir'] );
		if ( $base_dir === false ) {
			return false;
		}
		$app_dir = $base_dir . DIRECTORY_SEPARATOR . AWSM_JOBS_UPLOAD_DIR_NAME . DIRECTORY_SEPARATOR;
		return strpos( $real_file, $app_dir ) === 0;
	}

	/**
	 * Attachments inherit the 'publish' status of their parent application, which lets any user with
	 * the 'read' capability read resumes. Require the application edit capability instead.
	 *
	 * A logged-in applicant is the author of the files they uploaded, so core also lets an Author
	 * edit or delete their own resume after applying. Editing or deleting a file needs the same
	 * capability on the application, on top of what core asks for: this only ever restricts.
	 *
	 * @param string[] $caps    Primitive capabilities required.
	 * @param string   $cap     Capability being checked.
	 * @param int      $user_id User ID.
	 * @param array    $args    Additional arguments, the post ID first.
	 * @return string[]
	 */
	public function application_attachment_meta_cap( $caps, $cap, $user_id, $args ) {
		if ( ! in_array( $cap, array( 'read_post', 'edit_post', 'delete_post' ), true ) || empty( $args[0] ) || ! self::is_application_attachment( $args[0] ) ) {
			return $caps;
		}
		$application_id = wp_get_post_parent_id( $args[0] );
		$is_attached    = $application_id && get_post_type( $application_id ) === 'awsm_job_application';
		if ( $cap === 'read_post' ) {
			return $is_attached ? map_meta_cap( 'edit_post', $user_id, $application_id ) : array( 'edit_others_applications' );
		}
		if ( $is_attached ) {
			$application_caps = map_meta_cap( $cap, $user_id, $application_id );
		} else {
			$application_caps = array( $cap === 'edit_post' ? 'edit_others_applications' : 'delete_others_applications' );
		}
		return array_values( array_unique( array_merge( (array) $caps, $application_caps ) ) );
	}

	public function application_attachment_oembed_data( $data, $post ) {
		if ( self::is_application_attachment( $post->ID ) && ! current_user_can( 'read_post', $post->ID ) ) {
			return false;
		}
		return $data;
	}

	public function job_updated_messages( $messages ) {
		global $post, $post_ID;

		$permalink   = get_permalink( $post_ID );
		$preview_url = function_exists( 'get_preview_post_link' ) ? get_preview_post_link( $post ) : add_query_arg( 'preview', 'true', $permalink );

		// Preview job link.
		$preview_post_link_html = sprintf(
			' <a target="_blank" href="%1$s">%2$s</a>',
			esc_url( $preview_url ),
			__( 'Preview Job listing', 'wp-job-openings' )
		);
		// Scheduled job preview link.
		$scheduled_post_link_html = sprintf(
			' <a target="_blank" href="%1$s">%2$s</a>',
			esc_url( $permalink ),
			__( 'Preview Job listing', 'wp-job-openings' )
		);
		// View job link.
		$view_post_link_html = sprintf(
			' <a href="%1$s">%2$s</a>',
			esc_url( $permalink ),
			__( 'View Job listing', 'wp-job-openings' )
		);

		$scheduled_date = date_i18n( get_awsm_jobs_date_format( 'scheduled-date' ) . ' @ ' . get_awsm_jobs_time_format( 'scheduled-date' ), strtotime( $post->post_date ) );

		$messages['awsm_job_openings'] = array(
			0  => '', // Unused. Messages start at index 1.
			1  => __( 'Job listing updated.', 'wp-job-openings' ) . $view_post_link_html,
			2  => __( 'Custom field updated.', 'default' ),
			3  => __( 'Custom field deleted.', 'default' ),
			4  => __( 'Job listing updated.', 'wp-job-openings' ),
			/* translators: %s: date and time of the revision */
			5  => isset( $_GET['revision'] ) ? sprintf( __( 'Job listing restored to revision from %s.', 'wp-job-openings' ), wp_post_revision_title( intval( $_GET['revision'] ), false ) ) : false,
			6  => __( 'Job listing published.', 'wp-job-openings' ) . $view_post_link_html,
			7  => __( 'Job listing saved.', 'wp-job-openings' ),
			8  => __( 'Job listing submitted.', 'wp-job-openings' ) . $preview_post_link_html,
			/* translators: %s: scheduled date */
			9  => sprintf( __( 'Job listing scheduled for: %s.', 'wp-job-openings' ), '<strong>' . $scheduled_date . '</strong>' ) . $scheduled_post_link_html,
			10 => __( 'Job listing draft updated.', 'wp-job-openings' ) . $preview_post_link_html,
		);

		$messages['awsm_job_application'] = array(
			0  => '', // Unused. Messages start at index 1.
			1  => __( 'Application updated.', 'wp-job-openings' ),
			2  => __( 'Custom field updated.', 'default' ),
			3  => __( 'Custom field deleted.', 'default' ),
			4  => __( 'Application updated.', 'wp-job-openings' ),
			/* translators: %s: date and time of the revision */
			5  => isset( $_GET['revision'] ) ? sprintf( __( 'Application restored to revision from %s.', 'wp-job-openings' ), wp_post_revision_title( intval( $_GET['revision'] ), false ) ) : false,
			6  => __( 'Application published.', 'wp-job-openings' ),
			7  => __( 'Application saved.', 'wp-job-openings' ),
			8  => __( 'Application submitted.', 'wp-job-openings' ),
			/* translators: %s: scheduled date */
			9  => sprintf( __( 'Application scheduled for: %s.', 'wp-job-openings' ), '<strong>' . $scheduled_date . '</strong>' ),
			10 => __( 'Application draft updated.', 'wp-job-openings' ),
		);
		return $messages;
	}

	public function jobs_bulk_updated_messages( $bulk_messages, $bulk_counts ) {
		$bulk_messages['awsm_job_openings'] = array(
			/* translators: %s: job count */
			'updated'   => _n( '%s job listing updated.', '%s job listings updated.', $bulk_counts['updated'], 'wp-job-openings' ),
			/* translators: %s: job count */
			'locked'    => _n( '%s job listing not updated, somebody is editing it.', '%s job listings not updated, somebody is editing them.', $bulk_counts['locked'], 'wp-job-openings' ),
			/* translators: %s: job count */
			'deleted'   => _n( '%s job listing permanently deleted.', '%s job listings permanently deleted.', $bulk_counts['deleted'], 'wp-job-openings' ),
			/* translators: %s: job count */
			'trashed'   => _n( '%s job listing moved to the Trash.', '%s job listings moved to the Trash.', $bulk_counts['trashed'], 'wp-job-openings' ),
			/* translators: %s: job count */
			'untrashed' => _n( '%s job listing restored from the Trash.', '%s job listings restored from the Trash.', $bulk_counts['untrashed'], 'wp-job-openings' ),
		);

		$bulk_messages['awsm_job_application'] = array(
			/* translators: %s: job application count */
			'updated'   => _n( '%s application updated.', '%s applications updated.', $bulk_counts['updated'], 'wp-job-openings' ),
			/* translators: %s: job application count */
			'locked'    => _n( '%s application not updated, somebody is editing it.', '%s applications not updated, somebody is editing them.', $bulk_counts['locked'], 'wp-job-openings' ),
			/* translators: %s: job application count */
			'deleted'   => _n( '%s application permanently deleted.', '%s applications permanently deleted.', $bulk_counts['deleted'], 'wp-job-openings' ),
			/* translators: %s: job application count */
			'trashed'   => _n( '%s application moved to the Trash.', '%s applications moved to the Trash.', $bulk_counts['trashed'], 'wp-job-openings' ),
			/* translators: %s: job application count */
			'untrashed' => _n( '%s application restored from the Trash.', '%s applications restored from the Trash.', $bulk_counts['untrashed'], 'wp-job-openings' ),
		);
		return $bulk_messages;
	}

	/**
	 * Redirect users with HR Role to job page instead of profile page after login.
	 *
	 * @param string $redirect_to The redirect destination URL.
	 * @param string $requested_redirect_to The requested redirect destination URL.
	 * @param WP_User|WP_Error $user WP_User object if login was successful, WP_Error object otherwise.
	 *
	 * @return string
	 */
	public function login_redirect( $redirect_to, $requested_redirect_to, $user ) {
		if ( ! is_wp_error( $user ) && ( empty( $redirect_to ) || 'wp-admin/' === $redirect_to || admin_url() === $redirect_to ) ) {
			if ( ! empty( $user->roles ) && is_array( $user->roles ) && in_array( 'hr', $user->roles ) && ! $user->has_cap( 'edit_posts' ) && $user->has_cap( 'edit_jobs' ) ) {
				$url = add_query_arg( array( 'page' => 'awsm-jobs-overview' ), admin_url( 'edit.php?post_type=awsm_job_openings' ) );
				/**
				 * Filters login redirection URL for the HR user.
				 *
				 * @since 2.1.1
				 *
				 * @param string $redirect_url The redirect destination URL.
				 * @param WP_User|WP_Error $user WP_User object if login was successful, WP_Error object otherwise.
				 */
				$redirect_url = apply_filters( 'awsm_jobs_login_redirect', esc_url_raw( $url ), $user );
				if ( ! empty( $redirect_url ) ) {
					$redirect_to = $redirect_url;
				}
			}
		}
		return $redirect_to;
	}

	public function woocommerce_disable_backend_access( $disable ) {
		if ( current_user_can( 'edit_jobs' ) ) {
			$disable = false;
		}
		return $disable;
	}

	public function change_add_title_for_awsm_job_openings( $title, $post ) {
		if ( $post->post_type === 'awsm_job_openings' ) {
			$title = 'Add Job Title';
		}
		return $title;
	}
}
