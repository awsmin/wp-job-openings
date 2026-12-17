/**
 * Global setup: authenticates as admin via HTTP POST to wp-login.php and saves
 * browser storage state so every test worker can reuse the session without re-logging in.
 * Uses plain HTTP requests — no browser launch needed, avoids Chrome policy issues.
 */

import fs   from 'fs';
import path from 'path';
import dns  from 'dns';
import http  from 'http';
import https from 'https';
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';

// Force IPv4 for localhost so XAMPP (127.0.0.1) is reached, not IPv6 ::1.
dns.setDefaultResultOrder( 'ipv4first' );

dotenv.config( { path: path.join( __dirname, '../.env' ) } );

const WP_BASE_URL = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
const WP_USERNAME = process.env.WP_USERNAME ?? '';
const WP_PASSWORD = process.env.WP_PASSWORD ?? '';

if ( ! WP_BASE_URL || ! WP_USERNAME || ! WP_PASSWORD ) {
	throw new Error(
		'Missing required env vars: WP_BASE_URL, WP_USERNAME, WP_PASSWORD.\n' +
		'Copy tests/e2e/.env.sample to tests/e2e/.env and fill in your site details.'
	);
}

// Must match the path used in playwright.config.ts.
export const STORAGE_STATE_PATH =
	process.env.STORAGE_STATE_PATH ||
	path.join( process.cwd(), 'artifacts/storage-states/admin.json' );

// ── HTTP helper ───────────────────────────────────────────────────────────────

function httpRequest(
	url: string,
	options: http.RequestOptions & { body?: string }
): Promise<{ status: number; headers: http.IncomingMessage[ 'headers' ]; body: string }> {
	return new Promise( ( resolve, reject ) => {
		const parsed = new URL( url );
		const lib    = parsed.protocol === 'https:' ? https : http;
		const req    = lib.request(
			{
				...options,
				hostname: parsed.hostname,
				port:     parsed.port || undefined,
				path:     parsed.pathname + parsed.search,
			},
			( res ) => {
				let body = '';
				res.on( 'data', ( chunk ) => ( body += chunk ) );
				res.on( 'end',  () => resolve( { status: res.statusCode ?? 0, headers: res.headers, body } ) );
			}
		);
		req.on( 'error', reject );
		if ( options.body ) req.write( options.body );
		req.end();
	} );
}

function parseCookies( raw: string | string[] | undefined ): Record<string, string> {
	const result: Record<string, string> = {};
	const list = Array.isArray( raw ) ? raw : raw ? [ raw ] : [];
	for ( const header of list ) {
		const [ pair ] = header.split( ';' );
		const eq       = pair.indexOf( '=' );
		if ( eq !== -1 ) {
			result[ pair.slice( 0, eq ).trim() ] = pair.slice( eq + 1 ).trim();
		}
	}
	return result;
}

// ── Global setup ──────────────────────────────────────────────────────────────

export default async function globalSetup() {
	fs.mkdirSync( path.dirname( STORAGE_STATE_PATH ), { recursive: true } );

	const loginUrl = `${ WP_BASE_URL }/wp-login.php`;
	const body     = new URLSearchParams( {
		log:          WP_USERNAME,
		pwd:          WP_PASSWORD,
		'wp-submit':  'Log In',
		redirect_to:  '/wp-admin/',
		testcookie:   '1',
	} ).toString();

	try {
		const res = await httpRequest( loginUrl, {
			method:  'POST',
			headers: {
				'Content-Type':   'application/x-www-form-urlencoded',
				'Content-Length': String( Buffer.byteLength( body ) ),
				Cookie:           'wordpress_test_cookie=WP%20Cookie%20check',
			},
			body,
		} );

		const cookies   = parseCookies( res.headers[ 'set-cookie' ] );
		const hostname  = new URL( WP_BASE_URL ).hostname;
		const authCookies = Object.entries( cookies )
			.filter( ( [ name ] ) => name.startsWith( 'wordpress_' ) || name.startsWith( 'wp-settings' ) )
			.map( ( [ name, value ] ) => ( {
				name,
				value,
				domain:   hostname,
				path:     '/',
				expires:  -1,
				httpOnly: false,
				secure:   WP_BASE_URL.startsWith( 'https' ),
				sameSite: 'Lax' as const,
			} ) );

		if ( authCookies.length === 0 ) {
			throw new Error( 'No WordPress auth cookies returned — check credentials in .env.' );
		}

		const storageState = { cookies: authCookies, origins: [] };
		fs.writeFileSync( STORAGE_STATE_PATH, JSON.stringify( storageState, null, 2 ) );
		console.log( `\n✔  WordPress login successful (${ authCookies.length } cookies saved).\n` );

	} catch ( error: any ) {
		const emptyState = { cookies: [], origins: [] };
		fs.writeFileSync( STORAGE_STATE_PATH, JSON.stringify( emptyState, null, 2 ) );
		console.warn(
			`\n⚠  Login failed at: ${ WP_BASE_URL }\n` +
			`⚠  Reason: ${ error?.message ?? error }\n` +
			`⚠  Tests that need a logged-in session will fail.\n`
		);
	}
}
