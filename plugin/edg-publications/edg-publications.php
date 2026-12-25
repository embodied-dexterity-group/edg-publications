<?php
/**
 * Plugin Name:       EDG Publications
 * Plugin URI:        https://github.com/embodied-dexterity-group/edg-publications
 * Description:       Shows the lab's publication list from a BibTeX file on GitHub. Add the shortcode [edg_publications] to any page.
 * Version:           1.0.1
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Embodied Dexterity Group
 * License:           MIT
 * Text Domain:       edg-publications
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class EDG_Publications {

	const VERSION     = '1.0.1';
	const OPTION      = 'edg_pubs_settings';
	const LAST_GOOD   = 'edg_pubs_last_good';
	const TRANSIENT   = 'edg_pubs_cache_';
	const DEFAULT_SRC = 'https://raw.githubusercontent.com/embodied-dexterity-group/edg-publications/main/publications.bib';
	const PAGE        = 'edg-publications';

	public static function init() {
		add_shortcode( 'edg_publications', array( __CLASS__, 'shortcode' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
		add_action( 'admin_menu', array( __CLASS__, 'admin_menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_action( 'admin_post_edg_pubs_refresh', array( __CLASS__, 'handle_refresh' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), array( __CLASS__, 'action_links' ) );
	}

	/** Saved settings merged with defaults. */
	public static function settings() {
		$saved = get_option( self::OPTION, array() );
		return wp_parse_args(
			is_array( $saved ) ? $saved : array(),
			array(
				'src'           => self::DEFAULT_SRC,
				'highlight'     => 'Stuart, H',
				'cache_minutes' => 30,
			)
		);
	}

	// ------------------------------------------------------------------ front end

	public static function register_assets() {
		wp_register_style( 'edg-publications', plugins_url( 'assets/edg-publications.css', __FILE__ ), array(), self::VERSION );
		wp_register_script( 'edg-publications', plugins_url( 'assets/edg-publications.js', __FILE__ ), array(), self::VERSION, true );

		// Load the stylesheet in <head> on pages that use the shortcode (avoids a flash of unstyled content).
		if ( is_singular() ) {
			$post = get_post();
			if ( $post && has_shortcode( $post->post_content, 'edg_publications' ) ) {
				wp_enqueue_style( 'edg-publications' );
			}
		}
	}

	/**
	 * [edg_publications src="..." highlight="Stuart, H"]
	 * Prints the BibTeX text inline; assets/edg-publications.js turns it into the list.
	 */
	public static function shortcode( $atts ) {
		static $count = 0;
		$s    = self::settings();
		$atts = shortcode_atts(
			array(
				'src'       => $s['src'],
				'highlight' => $s['highlight'],
			),
			$atts,
			'edg_publications'
		);

		wp_enqueue_style( 'edg-publications' );
		wp_enqueue_script( 'edg-publications' );

		$data = self::get_data( $atts['src'] );
		if ( '' === $data['bib'] ) {
			return '<p class="edg-pubs-error">' . esc_html__( 'The publication list is temporarily unavailable. Please check back soon.', 'edg-publications' ) . '</p>';
		}

		$count++;
		$data_id = 'edg-pubs-data-' . $count;
		$out     = '<div class="edg-pubs" data-inline="' . esc_attr( $data_id ) . '" data-highlight="' . esc_attr( $atts['highlight'] ) . '"';
		if ( ! empty( $data['updated'] ) ) {
			$out .= ' data-updated="' . esc_attr( date_i18n( 'F Y', (int) $data['updated'] ) ) . '"';
		}
		$base = ! empty( $data['base'] ) ? $data['base'] : substr( $atts['src'], 0, strrpos( $atts['src'], '/' ) + 1 );
		$out .= ' data-base="' . esc_url( $base ) . '"';
		$out .= '><noscript><p>' . esc_html__( 'Please enable JavaScript to see the publication list, or download it as BibTeX:', 'edg-publications' )
			. ' <a href="' . esc_url( $atts['src'] ) . '">publications.bib</a></p></noscript></div>';
		// Raw BibTeX inside a non-executable script tag; only "</script" needs neutralising.
		$out .= '<script type="text/plain" id="' . esc_attr( $data_id ) . '">'
			. str_ireplace( '</script', '<\/script', $data['bib'] ) . '</script>';
		return $out;
	}

	// ------------------------------------------------------------------ data

	private static function cache_key( $src ) {
		return self::TRANSIENT . md5( $src );
	}

	/**
	 * Returns array( bib, fetched, updated, error, count ), cached for the configured time.
	 * If GitHub cannot be reached, the last good copy is served.
	 */
	public static function get_data( $src, $force = false ) {
		$key = self::cache_key( $src );
		if ( ! $force ) {
			$cached = get_transient( $key );
			if ( is_array( $cached ) && isset( $cached['bib'] ) ) {
				return $cached;
			}
		}

		$s       = self::settings();
		$minutes = min( 1440, max( 5, (int) $s['cache_minutes'] ) );
		$last    = get_option( self::LAST_GOOD, array() );
		$last    = ( is_array( $last ) && isset( $last['src'] ) && $last['src'] === $src ) ? $last : array();

		// For GitHub raw URLs, ask the API for the latest commit of the file: this gives the
		// "last updated" date and an exact-commit URL that skips GitHub's 5-minute raw cache.
		$commit = self::github_latest_commit( $src );
		$fetch  = $commit ? $commit['raw_url'] : $src;

		$resp = wp_remote_get( $fetch, array( 'timeout' => 15 ) );
		$code = is_wp_error( $resp ) ? 0 : (int) wp_remote_retrieve_response_code( $resp );
		$body = ( 200 === $code ) ? (string) wp_remote_retrieve_body( $resp ) : '';

		if ( '' !== $body && preg_match( '/^\s*@\w+\s*\{/m', $body ) ) {
			$updated = $commit ? $commit['time'] : 0;
			if ( ! $updated && ! empty( $last['updated'] ) ) {
				$updated = (int) $last['updated'];
			}
			$data = array(
				'src'     => $src,
				// folder of the fetched file: relative paths in the .bib (e.g. images/foo.png) resolve against it
				'base'    => substr( $fetch, 0, strrpos( $fetch, '/' ) + 1 ),
				'bib'     => self::resolve_previews( $body ),
				'fetched' => time(),
				'updated' => $updated,
				'count'   => preg_match_all( '/^\s*@(?!comment|string|preamble)\w+\s*\{/mi', $body ),
				'error'   => '',
			);
			update_option( self::LAST_GOOD, $data, false );
		} else {
			$error = is_wp_error( $resp ) ? $resp->get_error_message() : sprintf( 'HTTP %d', $code );
			if ( '' === $body && 200 === $code ) {
				$error = __( 'The file was empty or not BibTeX.', 'edg-publications' );
			}
			$data = $last ? $last : array(
				'src'     => $src,
				'bib'     => '',
				'fetched' => 0,
				'updated' => 0,
				'count'   => 0,
			);
			$data['error'] = $error;
			$minutes       = 5; // try again soon
		}

		set_transient( $key, $data, $minutes * MINUTE_IN_SECONDS );
		return $data;
	}

	/** For https://raw.githubusercontent.com/OWNER/REPO/BRANCH/PATH, returns time + exact-commit raw URL. */
	private static function github_latest_commit( $src ) {
		if ( ! preg_match( '#^https://raw\.githubusercontent\.com/([^/]+)/([^/]+)/([^/]+)/(.+)$#', $src, $m ) ) {
			return null;
		}
		list( , $owner, $repo, $branch, $path ) = $m;
		$api  = sprintf(
			'https://api.github.com/repos/%s/%s/commits?sha=%s&path=%s&per_page=1',
			rawurlencode( $owner ),
			rawurlencode( $repo ),
			rawurlencode( $branch ),
			rawurlencode( $path )
		);
		$resp = wp_remote_get( $api, array( 'timeout' => 10, 'headers' => array( 'Accept' => 'application/vnd.github+json' ) ) );
		if ( is_wp_error( $resp ) || 200 !== (int) wp_remote_retrieve_response_code( $resp ) ) {
			return null;
		}
		$json = json_decode( wp_remote_retrieve_body( $resp ), true );
		if ( empty( $json[0]['sha'] ) || ! preg_match( '/^[0-9a-f]{40}$/', $json[0]['sha'] ) ) {
			return null;
		}
		$date = isset( $json[0]['commit']['committer']['date'] ) ? strtotime( $json[0]['commit']['committer']['date'] ) : 0;
		return array(
			'time'    => $date ? $date : 0,
			'raw_url' => sprintf( 'https://raw.githubusercontent.com/%s/%s/%s/%s', $owner, $repo, $json[0]['sha'], $path ),
		);
	}

	/** Swap full-size thumbnails from this site's Media Library for the smaller "medium" size. */
	private static function resolve_previews( $bib ) {
		return preg_replace_callback(
			'/^(\s*preview\s*=\s*\{)([^}]*)(\})/mi',
			function ( $m ) {
				$url = trim( $m[2] );
				$id  = attachment_url_to_postid( $url );
				if ( ! $id ) { // e.g. image-2048x2022.png or image-scaled.png
					$base = preg_replace( '/-(\d+x\d+|scaled)(?=\.[a-z0-9]+$)/i', '', $url );
					if ( $base !== $url ) {
						$id = attachment_url_to_postid( $base );
					}
				}
				if ( $id ) {
					$small = wp_get_attachment_image_url( $id, 'medium' );
					if ( $small ) {
						$url = $small;
					}
				}
				return $m[1] . $url . $m[3];
			},
			$bib
		);
	}

	// ------------------------------------------------------------------ admin

	public static function action_links( $links ) {
		$url = admin_url( 'options-general.php?page=' . self::PAGE );
		array_unshift( $links, '<a href="' . esc_url( $url ) . '">' . esc_html__( 'Settings', 'edg-publications' ) . '</a>' );
		return $links;
	}

	public static function admin_menu() {
		add_options_page(
			__( 'EDG Publications', 'edg-publications' ),
			__( 'EDG Publications', 'edg-publications' ),
			'manage_options',
			self::PAGE,
			array( __CLASS__, 'render_admin' )
		);
	}

	public static function register_settings() {
		register_setting(
			'edg_pubs',
			self::OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize' ),
			)
		);
	}

	public static function sanitize( $in ) {
		$old = self::settings();
		$in  = is_array( $in ) ? $in : array();
		$out = $old;

		$src = isset( $in['src'] ) ? esc_url_raw( trim( $in['src'] ), array( 'https' ) ) : '';
		if ( $src ) {
			$out['src'] = $src;
		} else {
			add_settings_error( self::OPTION, 'src', __( 'The BibTeX address must start with https://. The previous address was kept.', 'edg-publications' ) );
		}
		$out['highlight']     = isset( $in['highlight'] ) ? sanitize_text_field( $in['highlight'] ) : $old['highlight'];
		$out['cache_minutes'] = isset( $in['cache_minutes'] ) ? min( 1440, max( 5, absint( $in['cache_minutes'] ) ) ) : $old['cache_minutes'];

		delete_transient( self::cache_key( $old['src'] ) );
		delete_transient( self::cache_key( $out['src'] ) );
		return $out;
	}

	public static function handle_refresh() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'edg-publications' ) );
		}
		check_admin_referer( 'edg_pubs_refresh' );
		$s = self::settings();
		self::get_data( $s['src'], true );
		wp_safe_redirect( add_query_arg( 'edg_refreshed', '1', admin_url( 'options-general.php?page=' . self::PAGE ) ) );
		exit;
	}

	public static function render_admin() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$s    = self::settings();
		$data = self::get_data( $s['src'] );
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'EDG Publications', 'edg-publications' ); ?></h1>

			<?php if ( isset( $_GET['edg_refreshed'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification.Recommended ?>
				<div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'The list was reloaded from GitHub.', 'edg-publications' ); ?></p></div>
			<?php endif; ?>

			<h2><?php esc_html_e( 'Status', 'edg-publications' ); ?></h2>
			<table class="widefat striped" style="max-width:760px">
				<tbody>
					<tr>
						<th scope="row"><?php esc_html_e( 'Publications loaded', 'edg-publications' ); ?></th>
						<td><?php echo esc_html( isset( $data['count'] ) ? (int) $data['count'] : 0 ); ?></td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Last change on GitHub', 'edg-publications' ); ?></th>
						<td><?php echo ! empty( $data['updated'] ) ? esc_html( date_i18n( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), (int) $data['updated'] ) ) : '&mdash;'; ?></td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Last fetched', 'edg-publications' ); ?></th>
						<td>
							<?php
							echo ! empty( $data['fetched'] )
								/* translators: %s: time difference, e.g. "5 mins" */
								? esc_html( sprintf( __( '%s ago', 'edg-publications' ), human_time_diff( (int) $data['fetched'] ) ) )
								: '&mdash;';
							?>
						</td>
					</tr>
					<?php if ( ! empty( $data['error'] ) ) : ?>
						<tr>
							<th scope="row"><?php esc_html_e( 'Last problem', 'edg-publications' ); ?></th>
							<td style="color:#b32d2e">
								<?php echo esc_html( $data['error'] ); ?>
								<?php if ( '' !== $data['bib'] ) : ?>
									<br><?php esc_html_e( 'Visitors still see the last list that loaded correctly.', 'edg-publications' ); ?>
								<?php endif; ?>
							</td>
						</tr>
					<?php endif; ?>
				</tbody>
			</table>

			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="margin:12px 0 28px">
				<input type="hidden" name="action" value="edg_pubs_refresh">
				<?php wp_nonce_field( 'edg_pubs_refresh' ); ?>
				<?php submit_button( __( 'Reload from GitHub now', 'edg-publications' ), 'secondary', 'submit', false ); ?>
				<p class="description">
					<?php
					/* translators: %d: number of minutes */
					echo esc_html( sprintf( __( 'Otherwise the page checks GitHub for changes every %d minutes.', 'edg-publications' ), (int) $s['cache_minutes'] ) );
					?>
				</p>
			</form>

			<h2><?php esc_html_e( 'How to use', 'edg-publications' ); ?></h2>
			<p><?php esc_html_e( 'Add this shortcode to a page (in the block editor, use a Shortcode block):', 'edg-publications' ); ?> <code>[edg_publications]</code></p>

			<h2><?php esc_html_e( 'Settings', 'edg-publications' ); ?></h2>
			<form method="post" action="options.php">
				<?php settings_fields( 'edg_pubs' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="edg-src"><?php esc_html_e( 'BibTeX file address', 'edg-publications' ); ?></label></th>
						<td>
							<input id="edg-src" type="url" class="large-text code" name="<?php echo esc_attr( self::OPTION ); ?>[src]" value="<?php echo esc_attr( $s['src'] ); ?>">
							<p class="description"><?php esc_html_e( 'The "raw" address of publications.bib on GitHub.', 'edg-publications' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="edg-hl"><?php esc_html_e( 'Highlighted author', 'edg-publications' ); ?></label></th>
						<td>
							<input id="edg-hl" type="text" class="regular-text" name="<?php echo esc_attr( self::OPTION ); ?>[highlight]" value="<?php echo esc_attr( $s['highlight'] ); ?>">
							<p class="description"><?php esc_html_e( 'Last name, first initial. Separate several authors with a semicolon, e.g. "Stuart, H; Lee, J".', 'edg-publications' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="edg-cache"><?php esc_html_e( 'Check GitHub every', 'edg-publications' ); ?></label></th>
						<td>
							<input id="edg-cache" type="number" min="5" max="1440" step="5" class="small-text" name="<?php echo esc_attr( self::OPTION ); ?>[cache_minutes]" value="<?php echo esc_attr( (int) $s['cache_minutes'] ); ?>">
							<?php esc_html_e( 'minutes', 'edg-publications' ); ?>
						</td>
					</tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}
}

EDG_Publications::init();
