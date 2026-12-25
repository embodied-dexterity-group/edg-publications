<?php
// Runs when the plugin is deleted from Plugins > Installed Plugins: removes its saved data.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$settings = get_option( 'edg_pubs_settings', array() );
$sources  = array( 'https://raw.githubusercontent.com/embodied-dexterity-group/edg-publications/main/publications.bib' );
if ( is_array( $settings ) && ! empty( $settings['src'] ) ) {
	$sources[] = $settings['src'];
}
foreach ( array_unique( $sources ) as $src ) {
	delete_transient( 'edg_pubs_cache_' . md5( $src ) );
}
delete_option( 'edg_pubs_settings' );
delete_option( 'edg_pubs_last_good' );
