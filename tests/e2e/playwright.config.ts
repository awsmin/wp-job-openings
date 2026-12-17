import path from 'path';
import dns from 'dns';
import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

// Force IPv4 for localhost on Windows (XAMPP listens on 127.0.0.1, not ::1).
dns.setDefaultResultOrder( 'ipv4first' );
// Propagate to Playwright worker processes.
process.env.NODE_OPTIONS = ( process.env.NODE_OPTIONS ?? '' ) + ' --dns-result-order=ipv4first --max-old-space-size=4096';

dotenv.config( { path: path.join( __dirname, '.env' ) } );

const WP_BASE_URL = process.env.WP_BASE_URL;

export const STORAGE_STATE_PATH = path.join(
	process.cwd(),
	'artifacts/storage-states/admin.json'
);

process.env.STORAGE_STATE_PATH ??= STORAGE_STATE_PATH;

export default defineConfig( {
	testDir: 'tests',
	timeout: 180000,
	expect: { timeout: 30000 },
	fullyParallel: false,
	forbidOnly: !! process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: 1,
	reporter: [
		[ 'html', { outputFolder: '../../playwright-report', open: 'never' } ],
	],
	outputDir: '../../test-results',
	globalSetup: './config/global-setup.ts',
	use: {
		baseURL: WP_BASE_URL,
		storageState: STORAGE_STATE_PATH,
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
		actionTimeout: 30000,
		navigationTimeout: 60000,
	},
	tsconfig: path.join( __dirname, 'tsconfig.playwright.json' ),
	projects: [
		{
			name: 'chromium',
			use: { ...devices[ 'Desktop Chrome' ] },
		},
		{
			name: 'firefox',
			use: { ...devices[ 'Desktop Firefox' ] },
		},
		{
			name: 'webkit',
			use: { ...devices[ 'Desktop Safari' ] },
		},
	],
} );
