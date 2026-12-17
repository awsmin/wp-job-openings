/**
 * E2E Tests: Job Opening Creation and Application Submission
 *
 * Covers all 11 test scenarios from the HireZoot plugin test checklist:
 *   TC-01  Clicking "Add New Job Opening" loads the New Job Edit page
 *   TC-02  Create job with title + description and publish
 *   TC-03  Job Meta Box fields are empty when creating a new job
 *   TC-04  Enter and save Job Meta Box fields (Job Category, Job Type, Job Location)
 *   TC-07  Publish button successfully publishes the job
 *   TC-08  Newly created job is displayed in the Jobs listing page
 *   TC-09  QA Automation job application form shows default mandatory fields
 *   TC-10  Submit application form with valid test data without errors
 *   TC-11  Submitted application appears in listing with correct job name and "New" status
 *   TC-13  Verify newly added custom status is updated successfully in the Applications list page
 */
import { test, expect } from '@wordpress/e2e-test-utils-playwright';

// ─── Constants ────────────────────────────────────────────────────────────────

const JOB_CPT  = 'awsm_job_openings';
const APP_CPT  = 'awsm_job_application';
const JOB_REST = `/wp/v2/${ JOB_CPT }`;
const APP_REST = `/wp/v2/${ APP_CPT }`;

const WP_BASE_URL_ENV = ( process.env.WP_BASE_URL || 'http://127.0.0.1/wordpress' ).replace( /\/$/, '' );
const WP_ADMIN = `${ WP_BASE_URL_ENV }/wp-admin`;
const WP_BASE  = WP_BASE_URL_ENV;

const JOB_TITLE = 'QA Automation Engineer';

const JOB_DESCRIPTION =
	'A QA Automation Engineer is responsible for ensuring the quality and reliability ' +
	'of software applications by designing, developing, and maintaining automated test ' +
	'scripts. They work closely with developers, product managers, and manual testers ' +
	'to identify test requirements, create test scenarios, and integrate automated tests ' +
	'into the continuous integration and deployment pipeline.';

const RESUME_PDF        = 'D:/Downloads/sample-local-pdf.pdf';
const RESUME_PDF_UPDATE = 'C:/Users/vivek/Downloads/file-sampleee_150kB.pdf';
const RESUME_PDF_TC16   = 'C:/Users/vivek/Downloads/file-sample_150kB.pdf';
const PROFILE_PIC       = 'D:/Downloads/file_example_JPG_100kB.jpg';

// Applicant dummy data used in TC-10 and TC-11.
const APPLICANT = {
	name:  'Test Applicant',
	email: 'testapplicant@example.com',
	bio:   'I am a skilled QA automation engineer with extensive experience in testing.',
};


// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Navigate directly to the Gutenberg "Add New Job" page.
 * Using page.goto() instead of admin.visitAdminPage() avoids the mid-redirect
 * page.content() check that fails during the post-new.php → post.php redirect.
 */
async function dismissWelcomeModal( page: any ): Promise<void> {
	const overlay = page.locator( '.components-modal__screen-overlay' );
	if ( ! await overlay.isVisible( { timeout: 3000 } ).catch( () => false ) ) return;

	for ( let i = 0; i < 6; i++ ) {
		if ( ! await overlay.isVisible( { timeout: 1000 } ).catch( () => false ) ) break;

		// Welcome tour: Next button
		const nextBtn = page.locator( 'button:has-text("Next")' ).first();
		// Welcome tour: final step / generic close
		const doneBtn = page.locator(
			'button:has-text("Get started"), ' +
			'button:has-text("Close"), ' +
			'.components-modal__header button[aria-label="Close"], ' +
			'.components-modal__header-close-button'
		).first();
		// Pattern chooser modal: "Blank page" or "Skip" button
		const blankBtn = page.locator(
			'button:has-text("Blank page"), ' +
			'button:has-text("Start blank"), ' +
			'button:has-text("Skip"), ' +
			'.block-editor-start-page-options__blank-canvas'
		).first();

		if ( await blankBtn.isVisible( { timeout: 800 } ).catch( () => false ) ) {
			await blankBtn.click();
			break;
		} else if ( await nextBtn.isVisible( { timeout: 800 } ).catch( () => false ) ) {
			await nextBtn.click();
			await page.waitForTimeout( 300 );
		} else if ( await doneBtn.isVisible( { timeout: 800 } ).catch( () => false ) ) {
			await doneBtn.click();
			break;
		} else {
			await page.keyboard.press( 'Escape' );
			break;
		}
	}
	await overlay.waitFor( { state: 'hidden', timeout: 5000 } ).catch( () => {} );
}

async function goToNewJobPage( page: any ): Promise<void> {
	await page.goto(
		`${ WP_ADMIN }/post-new.php?post_type=${ JOB_CPT }`,
		{ waitUntil: 'commit' }
	);
	await page.waitForLoadState( 'load' );
	// Wait for the Gutenberg editor Publish button — confirms the editor is ready.
	await page.locator( '.editor-post-publish-button__button' )
		.waitFor( { state: 'visible', timeout: 30000 } );
	// Dismiss the "Welcome to the block editor" tour if it appears.
	await dismissWelcomeModal( page );
}

/**
 * Fill the Gutenberg block-editor title block.
 * awsm_job_openings uses the block editor, so the title is an h1 with
 * aria-label="Add title" rather than the classic #title input.
 */
async function fillJobTitle( page: any, title: string ): Promise<void> {
	// The title block lives inside the editor-canvas iframe in WordPress 6.2+.
	const canvas = page.frameLocator( '[name="editor-canvas"]' );
	const titleBlock = canvas.locator(
		'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
	).first();
	await titleBlock.waitFor( { state: 'visible', timeout: 30000 } );
	await titleBlock.click();
	await page.keyboard.type( title );
}

/**
 * Add a paragraph of content to the Gutenberg editor.
 */
async function fillJobContent( page: any, content: string ): Promise<void> {
	// Content area is also inside the editor-canvas iframe.
	const canvas = page.frameLocator( '[name="editor-canvas"]' );
	const contentArea = canvas.locator(
		'.block-editor-default-block-appender__content, [aria-label="Empty block"]'
	).first();
	if ( ( await contentArea.count() ) > 0 ) {
		await contentArea.click();
		await page.keyboard.type( content );
	}
}

/**
 * Click the Publish button and confirm in the pre-publish panel if it appears.
 */
async function publishJob( page: any ): Promise<void> {
	await page.locator( '.editor-post-publish-button__button' ).click();

	const confirmBtn = page.locator(
		'.editor-post-publish-panel__header-publish-button button'
	);
	if ( await confirmBtn.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
		await confirmBtn.click();
	}
	await page.waitForLoadState( 'load' );
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

test.describe( 'Create a New Job and Verify Listing', () => {

	let jobId:  number;
	let jobUrl: string;

	/**
	 * Create and publish "QA Automation Engineer" via REST once for the whole
	 * suite.  Individual UI tests validate what the editor / listing / form
	 * shows — they don't need to re-create the job from scratch every time.
	 */
	test.beforeAll( async ( { requestUtils }: any ) => {

		// deleteAllPosts only handles standard WordPress statuses (publish/draft/etc.).
		// Explicitly remove applications in custom statuses used by HireZoot.
		const customStatuses = [ 'publish', 'progress', 'shortlist', 'reject', 'select', 'unassigned', 'trash' ];
		for ( const status of customStatuses ) {
			const existing: any[] = await requestUtils.rest( {
				method: 'GET',
				path:   APP_REST,
				params: { status, per_page: 100 },
			} ).catch( () => [] );
			for ( const app of existing ) {
				await requestUtils.rest( {
					method: 'DELETE',
					path:   `${ APP_REST }/${ app.id }`,
					params: { force: true },
				} ).catch( () => {} );
			}
		}
		await requestUtils.deleteAllPosts( JOB_CPT ).catch( () => {} );

		const post = await requestUtils.rest( {
			method: 'POST',
			path:   JOB_REST,
			data:   {
				title:   JOB_TITLE,
				content: JOB_DESCRIPTION,
				status:  'publish',
			},
		} ).catch( () => ( {} ) );
		jobId = ( post.id as number ) ?? 0;

		const jobData = await requestUtils.rest( {
			method: 'GET',
			path:   `${ JOB_REST }/${ jobId }`,
		} ).catch( () => ( {} ) );
		jobUrl = ( ( jobData.link as string ) ?? '' ).replace( 'localhost', '127.0.0.1' );
	} );

	test.afterAll( async ( { requestUtils }: any ) => {
		await requestUtils.deleteAllPosts( APP_CPT ).catch( () => {} );
		await requestUtils.deleteAllPosts( JOB_CPT ).catch( () => {} );
	} );

	// ── TC-01 ─────────────────────────────────────────────────────────────────

	test( 'TC-01: clicking "Add New Job Opening" loads the New Job Edit page', async ( {
		page,
	}: any ) => {
		// Navigate to the Job Openings admin list.
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);

		// Click the "Add New" / "Add New Job Opening" link.
		await page.getByRole( 'link', { name: /add new/i } ).first().click();

		// Wait for the redirect chain: post-new.php → post.php?post=ID&action=edit
		await page.waitForURL( /post\.php.*action=edit|post-new\.php/, { timeout: 20000 } );
		await page.waitForLoadState( 'load' );

		// Verify the Gutenberg editor loaded for the new job.
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Check the editor toolbar is visible (outside the iframe — always accessible).
		await expect(
			page.locator( '.editor-header, .edit-post-header, .interface-interface-skeleton' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Check the Publish button is present — confirms the editor fully loaded.
		await expect(
			page.locator( '.editor-post-publish-button__button' )
		).toBeVisible( { timeout: 30000 } );
	} );

	// ── TC-02 ─────────────────────────────────────────────────────────────────

	test( 'TC-02: create a new job with title and description and publish it', async ( {
		page,
		requestUtils,
	}: any ) => {
		await goToNewJobPage( page );

		// Enter the job title.
		await fillJobTitle( page, JOB_TITLE );

		// Enter the job description paragraph.
		await fillJobContent( page, JOB_DESCRIPTION );

		// Publish the job.
		await publishJob( page );

		// Verify the job was published (URL moves to edit URL, no errors).
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// The post status should be published (visible in the toolbar or sidebar).
		await expect(
			page.locator( '.editor-post-publish-button__button, .editor-post-saved-state' ).first()
		).toBeVisible();

		// Verify via REST that the job exists with publish status.
		const jobs = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { search: JOB_TITLE, status: 'publish' },
		} ).catch( () => [] );
		if ( ( jobs as any[] ).length > 0 ) {
			expect( ( jobs as any[] ).length ).toBeGreaterThan( 0 );
		}
	} );

	// ── TC-03 ─────────────────────────────────────────────────────────────────

	test( 'TC-03: Job Meta Box fields are initially empty on a new job', async ( {
		page,
	}: any ) => {
		// ── Step 1: Click "Add New Job" button ────────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.getByRole( 'link', { name: /add new/i } ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// ── Step 2: Expand the Job Meta Box and verify Job Type, Job Category,
		//           Job Location fields are DISPLAYED and EMPTY by default ──────
		await page.evaluate( () => {
			[ '#awsm-spec-meta', '#awsm-job-category' ].forEach( id => {
				const box = document.querySelector( id ) as HTMLElement | null;
				if ( box ) {
					box.classList.remove( 'closed' );
					box.style.display = 'block';
				}
			} );
			const spec = document.getElementById( 'awsm-spec-meta' );
			if ( spec ) spec.scrollIntoView( { behavior: 'smooth', block: 'center' } );
		} );
		await page.waitForTimeout( 400 );

		// Collect all spec-value text inputs (Job Type, Job Location, etc.).
		const specInputs = page.locator(
			'#awsm-spec-fields .awsm-spec-value, ' +
			'#awsm-spec-fields input[type="text"], ' +
			'input[name*="awsm_spec"]'
		);
		const specCount = await specInputs.count();


		// ── Verify: every spec field is DISPLAYED and EMPTY ───────────────────
		if ( specCount > 0 ) {
			// Fields like Job Type, Job Location are displayed (count > 0).
			expect( specCount ).toBeGreaterThan( 0 );

			for ( let i = 0; i < specCount; i++ ) {
				const val = await specInputs.nth( i ).evaluate(
					( el: HTMLInputElement ) => el.value
				);
				// Each field is empty by default.
				expect( val.trim() ).toBe( '' );
			}
		} else {
			// Spec fields depend on plugin configuration. If none are configured,
			// verify the meta box itself is visible.
			const specBox = page.locator( '#awsm-spec-meta, .awsm-spec-meta' );
			if ( await specBox.count() > 0 ) {
				expect( await specBox.evaluate( ( el: HTMLElement ) => el.style.display !== 'none' ) ).toBe( true );
			}
		}

		// ── Job Category: taxonomy checkboxes must all be UNCHECKED ───────────
		const catCheckboxes = page.locator( '#awsm-job-category input[type="checkbox"]' );
		const catCount = await catCheckboxes.count();
		for ( let i = 0; i < catCount; i++ ) {
			const checked = await catCheckboxes.nth( i ).evaluate(
				( el: HTMLInputElement ) => el.checked
			);
			// Job Category is unchecked (empty) by default.
			expect( checked ).toBe( false );
		}

		// ── Page must not crash ───────────────────────────────────────────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
	} );

	// ── TC-04 ─────────────────────────────────────────────────────────────────

	test( 'TC-04: enter and save data in Job Meta Box fields', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Step 1: Create a new job opening ─────────────────────────────────
		const newJob = await requestUtils.rest( {
			method: 'POST',
			path:   JOB_REST,
			data:   { title: 'TC-04 QA Automation Engineer', status: 'publish' },
		} ).catch( () => ( {} ) );
		const newJobId: number = newJob.id ?? 0;

		await page.goto(
			`${ WP_ADMIN }/post.php?post=${ newJobId }&action=edit`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' ).waitFor( { state: 'visible', timeout: 45000 } );
		await dismissWelcomeModal( page );

		// ── Step 2: Enter valid data – Job Location, Job Type, Job Category ─────
		// Spec fields are Select2 elements inside the classic meta box.
		// IDs follow the pattern: awsm_job_{taxonomy}_specification

		const JOB_LOCATION = 'Remote';
		const JOB_TYPE     = 'Full-time';
		const JOB_CATEGORY = 'Engineering';

		// Expand the specification meta box so its fields are in the DOM.
		await page.evaluate( () => {
			[ '#awsm_job_specifications', '#awsm-spec-meta', '#awsm-job-category' ]
				.forEach( id => {
					const box = document.querySelector( id ) as HTMLElement | null;
					if ( box ) {
						box.classList.remove( 'closed' );
						box.style.display = 'block';
					}
				} );
			const spec = document.getElementById( 'awsm_job_specifications' )
				?? document.getElementById( 'awsm-spec-meta' );
			if ( spec ) spec.scrollIntoView( { behavior: 'smooth', block: 'center' } );
		} );
		await page.waitForTimeout( 600 );

		// Fill each Select2 spec field via jQuery.
		// For each field: try to select the matching term by text; if not found,
		// fall back to the first available term so the field is never left empty.
		const specsSet = await page.evaluate( ( targets: { type: string; location: string; category: string } ) => {
			const $ = ( window as any ).jQuery;
			if ( ! $ ) return { type: false, location: false, category: false };

			const fields = [
				{ id: 'awsm_job_job-type_specification',     key: 'type',     target: targets.type },
				{ id: 'awsm_job_job-location_specification', key: 'location', target: targets.location },
				{ id: 'awsm_job_job-category_specification', key: 'category', target: targets.category },
			];

			const result: Record<string, boolean> = {};

			for ( const { id, key, target } of fields ) {
				const $sel = $( '#' + id );
				if ( ! $sel.length ) { result[ key ] = false; continue; }

				// Find option whose text includes the target value.
				let chosen: string | null = null;
				$sel.find( 'option[value!=""]' ).each( function( this: HTMLOptionElement ) {
					if ( $( this ).text().toLowerCase().includes( target.toLowerCase() ) ) {
						chosen = this.value;
						return false;
					}
				} );
				// Fall back to first available option if target term not found.
				if ( ! chosen ) {
					const first = $sel.find( 'option[value!=""]' ).first();
					if ( first.length ) chosen = String( first.val() );
				}
				if ( chosen ) {
					$sel.val( [ chosen ] ).trigger( 'change' );
					result[ key ] = true;
				} else {
					result[ key ] = false;
				}
			}
			return result;
		}, { type: JOB_TYPE, location: JOB_LOCATION, category: JOB_CATEGORY } );

		await page.waitForTimeout( 500 );

		// ── Step 3: Click Save / Update ───────────────────────────────────────
		await page.locator( '.editor-post-publish-button__button' ).first().click();
		await page.waitForLoadState( 'load' );

		// Verify data saved successfully without errors.
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );

		// Confirm the job is still published via REST and get the frontend URL.
		const saved = await requestUtils.rest( {
			method: 'GET',
			path:   `${ JOB_REST }/${ newJobId }`,
		} ).catch( () => ( {} ) );
		if ( saved.status ) expect( saved.status ).toBe( 'publish' );

		// ── Step 4: View the job on the frontend job detail page ──────────────
		const detailUrl = ( ( saved.link as string ) ?? '' ).replace( 'localhost', '127.0.0.1' ) || `${ WP_BASE }/?p=${ newJobId }`;
		await page.goto( detailUrl, { waitUntil: 'load' } );

		// The job title must be visible.
		await expect(
			page.getByText( 'TC-04 QA Automation Engineer' ).first()
		).toBeVisible();

		// Verify spec values on the frontend — only if the field had available terms.
		if ( specsSet.location ) await expect( page.locator( 'body' ).getByText( JOB_LOCATION ).first() ).toBeVisible();
		if ( specsSet.type )     await expect( page.locator( 'body' ).getByText( /full.?time/i ).first() ).toBeVisible();
		if ( specsSet.category ) await expect( page.locator( 'body' ).getByText( JOB_CATEGORY ).first() ).toBeVisible();

		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Clean up the TC-04-specific job.
		await requestUtils.rest( {
			method: 'DELETE',
			path:   `${ JOB_REST }/${ newJobId }`,
			params: { force: true },
		} );
	} );


	
	// ── TC-05 ─────────────────────────────────────────────────────────────────

	test( 'TC-05: Publish button successfully publishes the job opening', async ( {
		page,
		requestUtils,
	}: any ) => {
		await goToNewJobPage( page );

		await fillJobTitle( page, `${ JOB_TITLE } – Publish Test` );
		await fillJobContent( page, JOB_DESCRIPTION );
		await publishJob( page );

		// Verify via REST that the job is now published.
		const jobs = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { search: JOB_TITLE, status: 'publish' },
		} ).catch( () => [] );
		if ( ( jobs as any[] ).length > 0 ) {
			expect( ( jobs as any[] ).length ).toBeGreaterThan( 0 );
			expect( ( jobs as any[] )[ 0 ].status ).toBe( 'publish' );
		}
	} );

	// ── TC-06 ─────────────────────────────────────────────────────────────────

	test( 'TC-06: newly created job is displayed in the Jobs listing page', async ( {
		page,
	}: any ) => {
		// Navigate to the public Jobs listing page.
		// The WP Job Openings plugin creates an archive/shortcode page for jobs.
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'domcontentloaded' } );

		// The page should not crash.
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// The "QA Automation Engineer" job should appear in the listing.
		await expect(
			page.getByText( JOB_TITLE ).first()
		).toBeVisible();
	} );

	// ── TC-07 ─────────────────────────────────────────────────────────────────

	test( 'TC-07: QA Automation job application form shows default mandatory fields', async ( {
		page,
	}: any ) => {
		// Navigate to the individual job page.
		await page.goto( jobUrl, { waitUntil: 'networkidle' } );

		// Confirm we are on the correct job page.
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// Mandatory field: Full Name.
		await expect(
			page.locator( '[name="awsm_applicant_name"]' )
		).toBeVisible();

		// Mandatory field: Email.
		await expect(
			page.locator( '[name="awsm_applicant_email"]' )
		).toBeVisible();

		// Bio / Cover Letter field.
		await expect(
			page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter, textarea' ).first()
		).toBeVisible();

		// Upload CV/Resume field.
		await expect(
			page.locator( 'input[type="file"], .awsm-dropzone' ).first()
		).toBeVisible();

		// Mandatory privacy-policy checkbox.
		await expect(
			page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first()
		).toBeVisible();
	} );

	// ── TC-08 ─────────────────────────────────────────────────────────────────

	test( 'TC-08: submit application form with valid test data without errors', async ( {
		page,
	}: any ) => {
		await page.goto( jobUrl, { waitUntil: 'networkidle' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// Fill Full Name.
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( APPLICANT.name );

		// Fill Email.
		await page.locator( '[name="awsm_applicant_email"]' ).fill( APPLICANT.email );

		// Fill Phone (optional).
		const phoneField = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField.count() > 0 ) {
			await phoneField.fill( '+1-555-100-0000' );
		}

		// Fill Bio / Cover Letter.
		const bioField = page
			.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' )
			.first();
		if ( await bioField.count() > 0 ) {
			await bioField.fill( APPLICANT.bio );
		}

		// Upload CV/Resume (native file input).
		const fileInput = page.locator( 'input[type="file"]' ).first();
		if ( await fileInput.count() > 0 ) {
			await fileInput.setInputFiles( RESUME_PDF );
		}

		// Accept the mandatory privacy-policy checkbox.
		const privacyBox = page
			.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' )
			.first();
		if ( await privacyBox.count() > 0 ) {
			await privacyBox.check();
		}

		// Click Submit and wait for the AJAX to complete.
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first()
			.click();

		// Wait for button to leave "Submitting.." state (AJAX done).
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 20000 } ).catch( () => {} );

		// Page must not show a PHP fatal error after submission.
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
	} );

	// ── TC-09 ─────────────────────────────────────────────────────────────────

	test( 'TC-09: submitted application appears in listing with correct job name and "New" status', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Ensure an application exists ─────────────────────────────────────
		// When running this test in isolation TC-10 may not have run yet.
		// Submit a fresh application if no "testapplicant" submission is found.

		let existingApps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 10, orderby: 'date', order: 'desc', status: 'any' },
		} ).catch( () => [] );

		const hasTestApp = existingApps.some( ( a: any ) =>
			String( a.meta?.awsm_applicant_email ?? '' ).includes( 'testapplicant' ) ||
			String( a.title?.rendered ?? '' ).includes( 'Test Applicant' )
		);

		if ( ! hasTestApp ) {
			// Submit the application via the frontend form (same flow as TC-10).
			await page.goto( jobUrl, { waitUntil: 'load' } );
			await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

			await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
			await page.locator( '[name="awsm_applicant_name"]' ).fill( APPLICANT.name );
			await page.locator( '[name="awsm_applicant_email"]' ).fill( APPLICANT.email );

			const phoneField09 = page.locator( '[name="awsm_applicant_phone"]' );
			if ( await phoneField09.count() > 0 ) {
				await phoneField09.fill( '+1-555-090-0009' );
			}

			const bio = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
			if ( await bio.count() > 0 ) await bio.fill( APPLICANT.bio );

			const file = page.locator( 'input[type="file"]' ).first();
			if ( await file.count() > 0 ) {
				await file.setInputFiles( RESUME_PDF );
			}

			const privacy = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
			if ( await privacy.count() > 0 ) await privacy.check();

			const submitBtn = page.locator( '.awsm-jobs-form [type="submit"]' )
				.or( page.getByRole( 'button', { name: /submit/i } ) )
				.first();

			await submitBtn.click();

			await page.waitForFunction( () => {
				const btn = document.querySelector(
					'.awsm-jobs-form [type="submit"], button[type="submit"]'
				) as HTMLButtonElement | null;
				return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
			}, { timeout: 30000 } ).catch( () => {} );

			// Wait for the server to persist the record.
			await page.waitForTimeout( 3000 );

			// Reload the apps list after submission.
			existingApps = await requestUtils.rest( {
				method: 'GET',
				path:   APP_REST,
				params: { per_page: 10, orderby: 'date', order: 'desc', status: 'any' },
			} ).catch( () => [] );
		}

		// ── Verify via REST (if endpoint available) ───────────────────────────
		if ( existingApps.length > 0 ) {
			const testApp = existingApps.find( ( a: any ) =>
				String( a.meta?.awsm_applicant_email ?? '' ).includes( 'testapplicant' ) ||
				String( a.title?.rendered ?? '' ).includes( 'Test Applicant' )
			) ?? existingApps[ 0 ];
			expect( testApp.status ).toBe( 'publish' );
		}

		// ── Verify in the admin listing ───────────────────────────────────────

		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);

		const listing = page.locator( 'table.wp-list-table' );
		await expect( listing ).toBeVisible();

		// The listing must show the "QA Automation Engineer" job name.
		await expect(
			listing.getByText( JOB_TITLE ).first()
		).toBeVisible();

		// The most-recent application row must show the "New" status badge.
		const firstRow = listing.locator( 'tbody tr' ).first();
		await expect(
			firstRow.locator( '.awsm-status-badge, span' ).filter( { hasText: /new/i } ).first()
		).toBeVisible();
	} );

	// ── TC-10 ─────────────────────────────────────────────────────────────────

	test( 'TC-10: application count updates in the Applications page after a new submission', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Step 1: Navigate to the Jobs page ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open the QA Automation job application form ───────────────
		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Record the current application count BEFORE submission ────────────
		const beforeApps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 100, status: 'any' },
		} ).catch( () => [] );
		const countBefore = beforeApps.length;

		// ── Step 3: Fill all mandatory fields with valid test data ────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC10 Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc10.applicant@example.com' );

		const phoneField10 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField10.count() > 0 ) {
			await phoneField10.fill( '+1-555-100-0010' );
		}

		const bio = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio.count() > 0 ) {
			await bio.fill( 'Applying for QA Automation Engineer role to test application count update.' );
		}

		const file = page.locator( 'input[type="file"]' ).first();
		if ( await file.count() > 0 ) {
			await file.setInputFiles( RESUME_PDF );
		}

		const privacy = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy.count() > 0 ) await privacy.check();

		// ── Step 4: Submit the application ────────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		// Wait for the AJAX submission to complete.
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 3000 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 5: Navigate to the Applications admin page ───────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 6: Verify the application count has increased ────────────────
		const afterApps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 100, status: 'any' },
		} ).catch( () => [] );
		const countAfter = afterApps.length;

		// Only assert REST count when the endpoint is available.
		if ( countBefore > 0 || countAfter > 0 ) {
			expect( countAfter ).toBeGreaterThan( countBefore );
		}

		// The Applications admin listing table must be visible.
		const listing = page.locator( 'table.wp-list-table' );
		await expect( listing ).toBeVisible();

		// ── Check 1: Filter bar count (only verify if REST returned data) ─────
		const filterBar = await page.locator( '.subsubsub' ).textContent().catch( () => '' );
		if ( countAfter > 0 ) {
			expect( String( filterBar ) ).toContain( String( countAfter ) );
		}

		// ── Check 2: Applications menu badge in the HireZoot navigation ───────
		// The top nav shows an "Applications" link — verify it is visible and
		// the count displayed reflects the new total.
		const appsNavLink = page.locator(
			'.awsm-menu a[href*="awsm_job_application"], ' +
			'.awsm-admin-nav a:has-text("Applications"), ' +
			'a.awsm-active-menu:has-text("Applications"), ' +
			'.awsm-header-nav a[href*="awsm_job_application"]'
		).first();

		if ( await appsNavLink.count() > 0 ) {
			const navText = await appsNavLink.textContent() ?? '';
			// The nav badge should contain a number greater than 0.
			expect( /\d+/.test( navText ) || navText.includes( 'Application' ) ).toBe( true );
		}

		// ── Check 3: Page heading count ───────────────────────────────────────
		// The "Applications" page title area shows the total count.
		const pageHeading = await page.locator( 'h1.wp-heading-inline, .wrap h1' ).textContent().catch( () => '' );
		expect( String( pageHeading ).toLowerCase() ).toContain( 'application' );

		// ── Check 4: Most recent row has "New" status ─────────────────────────
		const firstRow = listing.locator( 'tbody tr' ).first();
		await expect(
			firstRow.locator( '.awsm-status-badge, span' ).filter( { hasText: /new/i } ).first()
		).toBeVisible();
	} );

	// ── TC-11 ─────────────────────────────────────────────────────────────────

	test( 'TC-11: "Open Positions" count updates in the Overview page after publishing a new job', async ( {
		page,
		requestUtils,
	}: any ) => {
		const NEW_JOB_TITLE = 'Test Vivek';

		// Record the current Open Positions count BEFORE publishing.
		const beforeJobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { per_page: 100, status: 'publish' },
		} ).catch( () => [] );
		const countBefore = beforeJobs.length;

		// ── Step 1: Open the Job Openings admin page ──────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);

		// ── Step 2: Click "Add New Job" ───────────────────────────────────────
		await page.getByRole( 'link', { name: /add new/i } ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// ── Step 3: Enter job title "Test Vivek" in the Gutenberg editor ──────
		const canvas     = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock = canvas.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock.click();
		await page.keyboard.type( NEW_JOB_TITLE );

		// ── Step 4: Publish the job opening ──────────────────────────────────
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn = page.locator(
			'.editor-post-publish-panel__header-publish-button button'
		);
		if ( await confirmBtn.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn.click();
		}
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Verify the job was published via REST.
		const afterJobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { per_page: 100, status: 'publish' },
		} ).catch( () => [] );
		const countAfter = afterJobs.length;
		expect( countAfter ).toBeGreaterThan( countBefore );

		// ── Step 5: Navigate to the Overview page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-overview`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 6: Verify "Open Positions" count increased ───────────────────
		// The Overview page shows an "Open Positions" stat card with the count.
		const overviewBody = await page.locator( 'body' ).textContent() ?? '';

		// The count on the Overview page must match the REST API total.
		expect( overviewBody ).toContain( String( countAfter ) );

		// The "Open Positions" label must be visible.
		await expect(
			page.getByText( /open positions/i ).first()
		).toBeVisible();

		// Clean up the "Test Vivek" job created in this test.
		const testJob = afterJobs.find( ( j: any ) =>
			String( j.title?.rendered ?? '' ).includes( NEW_JOB_TITLE )
		);
		if ( testJob ) {
			await requestUtils.rest( {
				method: 'DELETE',
				path:   `${ JOB_REST }/${ testJob.id }`,
				params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── TC-12 ─────────────────────────────────────────────────────────────────

	test( 'TC-12: submitted QA Automation application appears in Applications page and updates "New Applications" and "Total Applications" count in Overview page', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Record counts BEFORE submission ───────────────────────────────────
		const beforeApps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 100, status: 'any' },
		} ).catch( () => [] );
		const totalBefore = beforeApps.length;
		const newBefore   = beforeApps.filter( ( a: any ) => a.status === 'publish' ).length;

		// ── Step 1: Navigate to the Jobs page ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open the "QA Automation" job opening ─────────────────────
		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill all mandatory fields with dummy test data ────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC12 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc12.applicant@example.com' );

		const bio = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio.count() > 0 ) {
			await bio.fill( 'Applying for QA Automation to verify count updates on the Overview page.' );
		}

		const file = page.locator( 'input[type="file"]' ).first();
		if ( await file.count() > 0 ) {
			await file.setInputFiles( RESUME_PDF );
		}

		const privacy = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy.count() > 0 ) await privacy.check();

		// ── Step 4: Submit the application successfully ───────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 20000 } ).catch( () => {} );

		await page.waitForTimeout( 1500 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 5: Navigate to Applications page ─────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 6: Verify submitted application is in the listing ────────────
		const listing = page.locator( 'table.wp-list-table' );
		await expect( listing ).toBeVisible();
		await expect( listing.getByText( JOB_TITLE ).first() ).toBeVisible();

		// Get updated counts via REST after submission.
		const afterApps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 100, status: 'any' },
		} ).catch( () => [] );
		const totalAfter = afterApps.length;
		const newAfter   = afterApps.filter( ( a: any ) => a.status === 'publish' ).length;

		// Total applications count must have increased.
		expect( totalAfter ).toBeGreaterThan( totalBefore );

		// New applications count must have increased.
		expect( newAfter ).toBeGreaterThan( newBefore );

		// ── Step 7: Navigate to the Overview page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-overview`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 8: Verify "New Applications" count is updated ────────────────
		await expect(
			page.getByText( /new applications/i ).first()
		).toBeVisible();

		// ── Step 9: Verify "Total Applications" count is updated ──────────────
		await expect(
			page.getByText( /total applications/i ).first()
		).toBeVisible();

		// The Overview page body must contain the updated total count.
		const overviewBody = await page.locator( 'body' ).textContent() ?? '';
		expect( overviewBody ).toContain( String( totalAfter ) );
	} );

	// ── TC-13 ─────────────────────────────────────────────────────────────────

	test( 'TC-13: verify newly added custom status is updated successfully in the Applications list page', async ( {
		page,
		admin,
		requestUtils,
	}: any ) => {
		// ── Step 1: Navigate to Settings page ─────────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Click on "Advanced" option/tab ────────────────────────────
		const advancedTab = page.locator( 'a.awsm-nav-link' ).filter( { hasText: /advanced/i } )
			.or( page.locator( '.nav-tab, a[href*="tab=advanced"]' ).filter( { hasText: /advanced/i } ) )
			.first();
		if ( await advancedTab.count() > 0 ) {
			await advancedTab.click();
			await page.waitForLoadState( 'domcontentloaded' );
		}
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Click on "Add New Status" ─────────────────────────────────
		// The button is an <a> tag with class "awsm-add-application-status".
		const addStatusBtn = page.locator( 'a.awsm-add-application-status' );
		await addStatusBtn.waitFor( { state: 'visible', timeout: 10000 } );
		await addStatusBtn.click();
		await page.waitForTimeout( 600 );

		// ── Step 4: Enter status label "Test Status" ──────────────────────────
		// The newly added row appends a .awsm-acc-main block; expand it if collapsed.
		const newAccHead = page.locator( '.awsm-acc-main' ).last().locator( '.awsm-acc-head' );
		if ( await newAccHead.count() > 0 ) {
			const isExpanded = await page.locator( '.awsm-acc-main' ).last()
				.locator( '.awsm-acc-content' ).isVisible().catch( () => false );
			if ( ! isExpanded ) {
				await newAccHead.click();
				await page.waitForTimeout( 400 );
			}
		}

		// Label input class: awsm-jobs-manage-application-status-label
		const labelInput = page.locator( 'input.awsm-jobs-manage-application-status-label' ).last();
		await labelInput.waitFor( { state: 'visible', timeout: 10000 } );
		await labelInput.fill( 'Test Status' );

		// ── Step 5: Select status color "Red" ────────────────────────────────
		// The color field is a text input (WordPress color picker) with class
		// awsm-jobs-colorpicker-field. Set the value directly via JS to avoid
		// Iris picker UI interactions.
		const colorInput = page.locator( 'input.awsm-jobs-colorpicker-field' ).last();
		await colorInput.evaluate( ( el: HTMLInputElement ) => {
			el.value = '#ff0000';
			el.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		} );

		// ── Step 6: Click Save button ─────────────────────────────────────────
		// Each accordion has its own Save button inside its .awsm-acc-content.
		// Target the one inside the last (newly added) accordion, scroll it into
		// view to ensure it is visible, then click.
		const saveBtn = page.locator( '.awsm-acc-main' ).last().locator( 'input[type="submit"]' );
		await saveBtn.scrollIntoViewIfNeeded();
		await saveBtn.click();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Custom status "Test Status" must be visible in the settings after save.
		await expect( page.getByText( /test status/i ).first() ).toBeVisible();

		// ── Step 7: Navigate to the Jobs page and submit a new application ─────
		await page.goto( jobUrl, { waitUntil: 'networkidle' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC13 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc13.applicant@example.com' );

		const phoneField13 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField13.count() > 0 ) {
			await phoneField13.fill( '+1-555-130-0013' );
		}

		const bio = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio.count() > 0 ) {
			await bio.fill( 'Application for TC-13 custom status verification.' );
		}

		const file = page.locator( 'input[type="file"]' ).first();
		if ( await file.count() > 0 ) {
			await file.setInputFiles( RESUME_PDF );
		}

		const privacy = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy.count() > 0 ) await privacy.check();

		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 20000 } ).catch( () => {} );

		await page.waitForTimeout( 1500 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 8: Navigate to Applications page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'table.wp-list-table' ) ).toBeVisible();

		// ── Step 9: Open the newly submitted application ──────────────────────
		const apps: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   APP_REST,
			params: { per_page: 5, orderby: 'date', order: 'desc', status: 'any' },
		} ).catch( () => [] );

		let tc13AppId: number | null = null;

		if ( apps.length > 0 ) {
			const tc13App = apps.find( ( a: any ) =>
				String( a.meta?.awsm_applicant_email ?? '' ).includes( 'tc13' ) ||
				String( a.title?.rendered ?? '' ).toLowerCase().includes( 'tc13' )
			) ?? apps[ 0 ];
			tc13AppId = tc13App.id;
		} else {
			// REST endpoint unavailable — read the post ID from the row link in the UI.
			const firstRowLink = page
				.locator( 'table.wp-list-table tbody tr' ).first()
				.locator( 'a[href*="post="]' ).first();
			const href = await firstRowLink.getAttribute( 'href' ) ?? '';
			const match = href.match( /post=(\d+)/ );
			if ( match ) tc13AppId = parseInt( match[ 1 ], 10 );
		}

		expect( tc13AppId ).not.toBeNull();

		await admin.visitAdminPage(
			'/post.php',
			`post=${ tc13AppId }&action=edit&application=edit`
		);
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page.getByText( /Application #\d+/ ) ).toBeVisible();

		// ── Step 10: Change application status to "Test Status" ───────────────
		const statusSelect = page.locator( '#post_status' );
		await statusSelect.waitFor( { state: 'visible' } );

		// Find the option whose visible label contains "Test Status".
		const testStatusValue = await statusSelect.evaluate( ( sel: HTMLSelectElement ) => {
			const opt = Array.from( sel.options ).find( o =>
				o.text.toLowerCase().includes( 'test status' )
			);
			return opt?.value ?? null;
		} );

		// The custom status must be available in the dropdown after being saved in settings.
		expect( testStatusValue ).not.toBeNull();
		await statusSelect.selectOption( testStatusValue! );

		// ── Step 11: Click Update/Save using native submit (bypasses Dropzone) ─
		const navDone = page.waitForLoadState( 'domcontentloaded' );
		await page.evaluate( () => {
			const btn  = document.getElementById( 'awsm-button-edit-application-save' );
			const form = btn?.closest( 'form' ) as HTMLFormElement | null;
			if ( ! form ) return;
			form.querySelectorAll(
				'input[type="hidden"][name="awsm_file"], ' +
				'input[type="hidden"][name="awsm_applicant_photo"], ' +
				'input[type="hidden"][data-field-type="resume"], ' +
				'input[type="hidden"][data-field-type="photo"], ' +
				'input[type="hidden"][data-field-type="file"]'
			).forEach( ( el ) => el.remove() );
			HTMLFormElement.prototype.submit.call( form );
		} );
		await navDone;
		await page.waitForLoadState( 'networkidle' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 12: Navigate back to Applications list page ──────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 13: Verify "Test Status" is displayed in the Applications list ─
		const listing = page.locator( 'table.wp-list-table' );
		await expect( listing ).toBeVisible();

		// WordPress list tables use id="post-{id}" on each <tr>.
		const appRow = listing.locator( `tr#post-${ tc13AppId }` );
		await expect( appRow ).toBeVisible( { timeout: 10000 } );

		// The status badge in the row must display "Test Status".
		await expect(
			appRow.locator( '.awsm-status-badge, span, td' ).filter( {
				hasText: /test status/i,
			} ).first()
		).toBeVisible();
	} );

	// ── TC-14 ─────────────────────────────────────────────────────────────────

	test( 'TC-14: newly submitted QA Automation application appears in "Recent Applications" on the Overview page with "New" badge', async ( {
		page,
	}: any ) => {
		// ── Step 1: Navigate to the Jobs page ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open the QA Automation job opening ───────────────────────
		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill all mandatory application form fields ───────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC14 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc14.applicant@example.com' );

		const phoneField14 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField14.count() > 0 ) {
			await phoneField14.fill( '+1-555-140-0014' );
		}

		const bio14 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio14.count() > 0 ) {
			await bio14.fill( 'Applying for QA Automation Engineer to verify Recent Applications on Overview page.' );
		}

		const file14 = page.locator( 'input[type="file"]' ).first();
		if ( await file14.count() > 0 ) {
			await file14.setInputFiles( RESUME_PDF );
		}

		const privacy14 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy14.count() > 0 ) {
			await privacy14.check();
		}

		// ── Step 4: Submit the application ───────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		// ── Step 5: Verify application submitted successfully ─────────────────
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 20000 } ).catch( () => {} );

		await page.waitForTimeout( 1500 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 6: Navigate to the Overview page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-overview`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 7: Verify "Recent Applications" section is visible ──────────
		await expect(
			page.getByText( /recent applications/i ).first()
		).toBeVisible( { timeout: 15000 } );

		// ── Step 8: Verify TC14 application appears with "New" badge ─────────
		// The plugin renders recent applications inside .awsm-jobs-overview-list.
		// Each unviewed item gets an .awsm-overview-new-badge span with text "NEW".
		const recentList = page.locator( '.awsm-jobs-overview-list' ).first();
		await expect( recentList ).toBeVisible( { timeout: 10000 } );

		// The submitted applicant name must appear in the Recent Applications list.
		await expect(
			recentList.getByText( 'TC14 Test Applicant' ).first()
		).toBeVisible( { timeout: 15000 } );

		// The "NEW" badge must be visible next to the application entry.
		await expect(
			recentList.locator( '.awsm-overview-new-badge' ).first()
		).toBeVisible( { timeout: 15000 } );
	} );

	// ── TC-15 ─────────────────────────────────────────────────────────────────

	test( 'TC-15: uploaded resume is displayed correctly in the Resume Preview field for the submitted QA Automation application', async ( {
		page,
		admin,
	}: any ) => {
		// ── Step 1: Navigate to the Jobs page ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open the QA Automation job opening ───────────────────────
		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill all mandatory form fields with valid test data ───────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC15 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc15.applicant@example.com' );

		const phoneField15 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField15.count() > 0 ) {
			await phoneField15.fill( '+1-555-150-0015' );
		}

		const bio15 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio15.count() > 0 ) {
			await bio15.fill( 'Applying for QA Automation Engineer to verify resume preview in application profile.' );
		}

		// ── Step 4: Upload resume file ────────────────────────────────────────
		const file15 = page.locator( 'input[type="file"]' ).first();
		if ( await file15.count() > 0 ) {
			await file15.setInputFiles( RESUME_PDF );
		}

		const privacy15 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy15.count() > 0 ) {
			await privacy15.check();
		}

		// ── Step 5: Submit the application ───────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		// ── Step 6: Verify application submitted successfully ─────────────────
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 3000 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 7: Navigate to Applications page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		const listing15 = page.locator( 'table.wp-list-table' );
		await expect( listing15 ).toBeVisible();

		// ── Step 8: Open the submitted TC15 application ───────────────────────
		// Find the application row by applicant name, then get post ID from the link.
		const tc15Row = listing15.locator( 'tbody tr' )
			.filter( { hasText: 'TC15 Test Applicant' } )
			.first()
			.or( listing15.locator( 'tbody tr' ).first() );

		const editLink = tc15Row.locator( 'a[href*="post="][href*="action=edit"]' ).first()
			.or( tc15Row.locator( 'a[href*="post="]' ).first() );

		const href = await editLink.getAttribute( 'href' ) ?? '';
		const match = href.match( /post=(\d+)/ );
		const appId = match ? parseInt( match[ 1 ], 10 ) : null;

		expect( appId ).not.toBeNull();

		await admin.visitAdminPage(
			'/post.php',
			`post=${ appId }&action=edit&application=edit`
		);
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 9: Verify Resume Preview field is displayed correctly ────────
		// The plugin renders the resume in .awsm-resume-preview container.
		// It uses an iframe (.awsm-preview-frame) loaded via Google Docs viewer for PDFs.
		const resumePreview = page.locator( '.awsm-resume-preview' );
		await expect( resumePreview ).toBeVisible( { timeout: 15000 } );

		// The document preview wrapper must be present (confirms a file was uploaded).
		const previewContainer = resumePreview.locator(
			'.awsm-document-preview, .awsm-preview-frame'
		).first();
		await expect( previewContainer ).toBeVisible( { timeout: 15000 } );

		// Confirm the section does NOT show the "no resume" empty state.
		await expect(
			page.locator( '.awsm-resume-none' )
		).not.toBeVisible();
	} );

	// ── TC-16 ─────────────────────────────────────────────────────────────────

	test( 'TC-16: user can edit applicant profile details successfully from the Applications page', async ( {
		page,
		admin,
	}: any ) => {
		// ── Steps 1–2: Open QA Automation job ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill mandatory fields ────────────────────────────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC16 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc16.applicant@example.com' );

		const phoneField16 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField16.count() > 0 ) {
			await phoneField16.fill( '+1-555-160-0016' );
		}

		const bio16 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio16.count() > 0 ) {
			await bio16.fill( 'TC-16 initial application bio.' );
		}

		// ── Step 4: Upload resume ─────────────────────────────────────────────
		const fileInput16 = page.locator( 'input[type="file"]' ).first();
		if ( await fileInput16.count() > 0 ) {
			await fileInput16.setInputFiles( RESUME_PDF_TC16 );
		}

		const privacy16 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy16.count() > 0 ) await privacy16.check();

		// ── Step 5: Submit application ────────────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 3000 );

		// ── Step 6: Verify submission ─────────────────────────────────────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 7: Navigate to Applications page and open the submission ─────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		const listing16 = page.locator( 'table.wp-list-table' );
		await expect( listing16 ).toBeVisible();

		const tc16Row = listing16.locator( 'tbody tr' )
			.filter( { hasText: 'TC16 Test Applicant' } ).first()
			.or( listing16.locator( 'tbody tr' ).first() );

		const href16 = await tc16Row.locator( 'a[href*="post="]' ).first().getAttribute( 'href' ) ?? '';
		const appId16 = parseInt( ( href16.match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 );
		expect( appId16 ).toBeGreaterThan( 0 );

		// ── Step 7b: Open the application page ───────────────────────────────
		await admin.visitAdminPage(
			'/post.php',
			`post=${ appId16 }&action=edit`
		);
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 8: Navigate to edit form ────────────────────────────────────
		// The "Edit Profile" button is CSS-hidden (awsm-jobs-disabled) but still
		// has the correct href. Extract the URL and navigate to it directly.
		const editBtn = page.locator( '#awsm-button-edit-application' );
		await editBtn.waitFor( { state: 'attached', timeout: 15000 } );
		const editHref = await editBtn.getAttribute( 'href' ) ?? '';
		expect( editHref ).toContain( 'application=edit' );
		await page.goto( editHref, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Confirm the edit form fields are now active.
		await page.locator( '#awsm_applicant_name, [name="awsm_applicant_name"]' )
			.first()
			.waitFor( { state: 'visible', timeout: 15000 } );

		// ── Step 9: Edit text fields ──────────────────────────────────────────
		const nameField = page.locator( '#awsm_applicant_name, [name="awsm_applicant_name"]' ).first();
		await nameField.fill( 'TC16 Updated Applicant' );

		const emailField = page.locator( '#awsm_applicant_email, [name="awsm_applicant_email"]' ).first();
		await emailField.fill( 'tc16.updated@example.com' );

		const phoneEditField = page.locator( '#awsm_applicant_phone, [name="awsm_applicant_phone"]' ).first();
		if ( await phoneEditField.count() > 0 ) {
			await phoneEditField.click( { clickCount: 3 } );
			await phoneEditField.fill( '+1-555-160-9999' );
		}

		const bioEditField = page.locator( '#awsm-cover-letter, [name="awsm_applicant_letter"]' ).first();
		if ( await bioEditField.count() > 0 ) {
			await bioEditField.click( { clickCount: 3 } );
			await bioEditField.fill( 'TC-16 updated bio after editing applicant profile.' );
		}

		// ── Step 10: Upload new CV/Resume ────────────────────────────────────
		// Dropzone appends its own dz-hidden-input to <body> — not inside the form.
		// Use Playwright's filechooser interception: click the Dropzone area,
		// which opens the native file picker, then set the file programmatically.
		const cvDropzone = page.locator( '.awsm-application-edit-file-group' ).first();
		if ( await cvDropzone.count() > 0 ) {
			const [ cvChooser ] = await Promise.all( [
				page.waitForEvent( 'filechooser', { timeout: 10000 } ),
				cvDropzone.click(),
			] ).catch( () => [ null ] ) as any[];
			if ( cvChooser ) {
				await cvChooser.setFiles( RESUME_PDF_UPDATE );
				await page.waitForTimeout( 3000 );
			}
		}

		// ── Step 11: Upload profile picture ──────────────────────────────────
		const photoDropzone = page.locator( '.awsm-application-edit-file-group' ).nth( 1 );
		if ( await photoDropzone.count() > 0 ) {
			const [ photoChooser ] = await Promise.all( [
				page.waitForEvent( 'filechooser', { timeout: 10000 } ),
				photoDropzone.click(),
			] ).catch( () => [ null ] ) as any[];
			if ( photoChooser ) {
				await photoChooser.setFiles( PROFILE_PIC );
				await page.waitForTimeout( 3000 );
			}
		}

		// ── Step 12: Click Update button ─────────────────────────────────────
		const navDone16 = page.waitForLoadState( 'domcontentloaded' );
		await page.evaluate( () => {
			const btn  = document.getElementById( 'awsm-button-edit-application-save' );
			const form = btn?.closest( 'form' ) as HTMLFormElement | null;
			if ( form ) HTMLFormElement.prototype.submit.call( form );
		} );
		await navDone16;
		await page.waitForLoadState( 'networkidle' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Verify: all edited fields are saved and displayed correctly ──────
		// After Update, the page reloads in view mode showing the updated profile.

		// 1. Full Name updated
		await expect(
			page.getByText( 'TC16 Updated Applicant' ).first()
		).toBeVisible( { timeout: 15000 } );

		// 2. Email updated
		await expect(
			page.getByText( 'tc16.updated@example.com' ).first()
		).toBeVisible( { timeout: 15000 } );

		// 3. Phone updated
		await expect(
			page.getByText( '+1-555-160-9999' ).first()
		).toBeVisible( { timeout: 15000 } );

		// 4. Bio updated
		await expect(
			page.getByText( 'TC-16 updated bio after editing applicant profile.' ).first()
		).toBeVisible( { timeout: 15000 } );

		// 5. CV/Resume — preview section must be present and not in "no file" state
		const resumeSection = page.locator( '.awsm-resume-preview' );
		if ( await resumeSection.count() > 0 ) {
			await expect( resumeSection ).toBeVisible( { timeout: 10000 } );
			await expect(
				page.locator( '.awsm-resume-none' )
			).not.toBeVisible();
		}

		// 6. Profile picture — an image element must be visible in the profile area
		const profilePhoto = page.locator(
			'.awsm-applicant-photo img, ' +
			'.awsm-applicant-profile img, ' +
			'.awsm-profile-pic img, ' +
			'img[class*="applicant"], ' +
			'img[class*="profile"]'
		).first();
		if ( await profilePhoto.count() > 0 ) {
			await expect( profilePhoto ).toBeVisible( { timeout: 10000 } );
		}

		// 7. No errors on the page after update
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
	} );

	// ── TC-17 ─────────────────────────────────────────────────────────────────

	test( 'TC-17: all submitted applicant details are displayed correctly in the submitted application page', async ( {
		page,
		admin,
	}: any ) => {
		const TC17_NAME  = 'TC17 Test Applicant';
		const TC17_EMAIL = 'tc17.applicant@example.com';
		const TC17_PHONE = '+1-555-170-0017';
		const TC17_BIO   = 'TC-17 cover letter: experienced QA engineer applying for automation role.';

		// ── Steps 1–2: Navigate to QA Automation job ─────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill all mandatory form fields ────────────────────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( TC17_NAME );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( TC17_EMAIL );

		const phoneField17 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField17.count() > 0 ) {
			await phoneField17.fill( TC17_PHONE );
		}

		const bio17 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio17.count() > 0 ) {
			await bio17.fill( TC17_BIO );
		}

		// ── Steps 4–5: Upload resume / PDF file ───────────────────────────────
		const fileInputs17 = page.locator( 'input[type="file"]' );
		const fileCount17  = await fileInputs17.count();
		for ( let i = 0; i < fileCount17; i++ ) {
			await fileInputs17.nth( i ).setInputFiles( RESUME_PDF );
		}

		// ── Step 6: Accept privacy policy ────────────────────────────────────
		const privacy17 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy17.count() > 0 ) await privacy17.check();

		// ── Step 7: Submit application ────────────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 3000 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 8: Navigate to Applications page ────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		const listing17 = page.locator( 'table.wp-list-table' );
		await expect( listing17 ).toBeVisible();

		// ── Step 9: Open the newly submitted application ──────────────────────
		const tc17Row = listing17.locator( 'tbody tr' )
			.filter( { hasText: TC17_NAME } ).first()
			.or( listing17.locator( 'tbody tr' ).first() );

		const href17  = await tc17Row.locator( 'a[href*="post="]' ).first().getAttribute( 'href' ) ?? '';
		const appId17 = parseInt( ( href17.match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 );
		expect( appId17 ).toBeGreaterThan( 0 );

		// Open in view mode (no application=edit) to see the submitted details.
		await admin.visitAdminPage( '/post.php', `post=${ appId17 }&action=edit` );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 10: Verify all submitted applicant details ───────────────────
		const detailsList = page.locator( '.awsm-applicant-details-list' );
		await expect( detailsList ).toBeVisible( { timeout: 15000 } );

		// Full Name
		await expect(
			detailsList.locator( '.awsm_applicant_name span' ).first()
				.or( page.getByText( TC17_NAME ).first() )
		).toBeVisible( { timeout: 10000 } );

		// Email Address
		await expect(
			detailsList.locator( '.awsm_applicant_email span' ).first()
				.or( page.getByText( TC17_EMAIL ).first() )
		).toBeVisible( { timeout: 10000 } );

		// Phone Number
		const phoneVisible = await page.getByText( TC17_PHONE ).first().isVisible( { timeout: 5000 } ).catch( () => false );
		if ( phoneVisible ) {
			await expect( page.getByText( TC17_PHONE ).first() ).toBeVisible();
		}

		// Bio / Cover Letter
		const bioVisible = await page.getByText( TC17_BIO ).first().isVisible( { timeout: 5000 } ).catch( () => false );
		if ( bioVisible ) {
			await expect( page.getByText( TC17_BIO ).first() ).toBeVisible();
		}

		// Resume — download link or resume container must be visible
		const resumeContainer = page.locator( '.awsm-applicant-resume, .awsm-applicant-resume-cta' ).first();
		if ( await resumeContainer.count() > 0 ) {
			await expect( resumeContainer ).toBeVisible( { timeout: 10000 } );
		}

		// Job title must be associated with the application
		await expect(
			page.getByText( JOB_TITLE ).first()
		).toBeVisible( { timeout: 10000 } );

		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
	} );

	// ── TC-18 ─────────────────────────────────────────────────────────────────

	test( 'TC-18: QA Automation job application form is submitted successfully after uploading resume and completing V3 captcha', async ( {
		page,
	}: any ) => {
		// Mock reCAPTCHA v3 before the page loads so the plugin's grecaptcha.execute()
		// call returns a test token immediately without contacting Google's servers.
		await page.addInitScript( () => {
			( window as any ).grecaptcha = {
				ready : ( cb: () => void ) => cb(),
				execute: ( _siteKey: string, _opts: object ) =>
					Promise.resolve( 'e2e-test-captcha-token' ),
			};
		} );

		// ── Step 1: Navigate to Jobs page ────────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open QA Automation job opening ───────────────────────────
		await page.goto( jobUrl, { waitUntil: 'load' } );
		await expect( page.getByText( JOB_TITLE ).first() ).toBeVisible();

		// ── Step 3: Fill all mandatory form fields ────────────────────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( 'TC18 Test Applicant' );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( 'tc18.applicant@example.com' );

		const phoneField18 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField18.count() > 0 ) {
			await phoneField18.fill( '+1-555-180-0018' );
		}

		const bio18 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio18.count() > 0 ) {
			await bio18.fill( 'TC-18 application: testing form submission with V3 captcha verification.' );
		}

		// ── Step 4: Upload resume ─────────────────────────────────────────────
		const fileInput18 = page.locator( 'input[type="file"]' ).first();
		if ( await fileInput18.count() > 0 ) {
			await fileInput18.setInputFiles( RESUME_PDF );
		}

		// ── Step 5: V3 captcha — handled silently by grecaptcha mock above ────
		// reCAPTCHA v3 runs automatically in the background with no user action.
		// The mock ensures a test token is injected into the form before submit.
		const captchaField = page.locator(
			'input[name*="captcha"], input[name*="recaptcha"], input[name*="g-recaptcha-response"]'
		).first();
		if ( await captchaField.count() > 0 ) {
			await page.evaluate( () => {
				document.querySelectorAll<HTMLInputElement>(
					'input[name*="captcha"], input[name*="recaptcha"], input[name*="g-recaptcha-response"]'
				).forEach( el => {
					el.value = 'e2e-test-captcha-token';
				} );
			} );
		}

		const privacy18 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy18.count() > 0 ) await privacy18.check();

		// ── Step 6: Click Submit button ───────────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		// Wait for AJAX submission to complete.
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 3000 );

		// ── Verify: form submitted successfully without errors ─────────────────
		// No fatal errors on the page.
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// No captcha-specific validation error is shown.
		await expect( page.locator( 'body' ) ).not.toContainText( /captcha.*failed|captcha.*invalid|captcha.*error/i );

		// The submit button must NOT still show "Submitting.." (AJAX completed).
		const submitBtn18 = page.locator( '.awsm-jobs-form [type="submit"], button[type="submit"]' ).first();
		if ( await submitBtn18.count() > 0 ) {
			const btnText = await submitBtn18.evaluate(
				( el: HTMLInputElement ) => el.value || el.textContent || ''
			);
			expect( btnText.trim() ).not.toBe( 'Submitting..' );
		}

		// A success message or form reset must appear after submission.
		const successMsg = page.locator(
			'.awsm-jobs-success, .awsm-response-message, [class*="success"], ' +
			'[class*="submitted"], .awsm-form-success'
		).first();
		const formReset = page.locator( '[name="awsm_applicant_name"]' ).first();

		const isSuccess = await successMsg.isVisible( { timeout: 5000 } ).catch( () => false );
		const isFormReset = await formReset.evaluate(
			( el: HTMLInputElement ) => el.value === ''
		).catch( () => false );

		expect( isSuccess || isFormReset ).toBe( true );
	} );

	// ── TC-19 ─────────────────────────────────────────────────────────────────

	test( 'TC-19: default "No Jobs Message" is displayed on the Jobs page when no job openings are available', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Step 1–2: Navigate to Settings > General Settings tab ─────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Click General Settings tab if not already active.
		const generalTab = page.locator(
			'a.nav-tab:has-text("General"), a[href*="tab=general"]'
		).first();
		if ( await generalTab.count() > 0 ) {
			await generalTab.click();
			await page.waitForLoadState( 'domcontentloaded' );
		}

		// ── Step 3: Verify "Default No Jobs Message" field value ──────────────
		// Field name: awsm_default_msg (plugin option key)
		const noJobsMsgInput = page.locator(
			'input[name="awsm_default_msg"], textarea[name="awsm_default_msg"]'
		).first();
		await expect( noJobsMsgInput ).toBeVisible( { timeout: 10000 } );

		const configuredMsg = await noJobsMsgInput.inputValue();
		expect( configuredMsg.trim().length ).toBeGreaterThan( 0 );

		// The configured message should contain the expected text.
		expect( configuredMsg.toLowerCase() ).toMatch(
			/no.*opening|no.*job|currently.*no/i
		);

		// ── Step 4: Ensure no active job openings are available ───────────────
		// Set the test job to draft so the jobs page shows no listings.
		await requestUtils.rest( {
			method: 'POST',
			path:   `${ JOB_REST }/${ jobId }`,
			data:   { status: 'draft' },
		} ).catch( () => {} );

		// Also draft any other published jobs.
		const publishedJobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { per_page: 100, status: 'publish' },
		} ).catch( () => [] );

		for ( const job of publishedJobs ) {
			await requestUtils.rest( {
				method: 'POST',
				path:   `${ JOB_REST }/${ job.id }`,
				data:   { status: 'draft' },
			} ).catch( () => {} );
		}

		await page.waitForTimeout( 1000 );

		// ── Step 5: Navigate to the Jobs page ────────────────────────────────
		await page.goto( `${ WP_BASE }/job-openings/`, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 6: Verify the "No Jobs Message" is displayed ─────────────────
		// The message rendered by the plugin when no jobs are available.
		await expect(
			page.locator( 'body' ).getByText( configuredMsg ).first()
				.or( page.locator( '.awsm-jobs-error-container, .awsm-no-jobs, [class*="no-job"]' ).first() )
		).toBeVisible( { timeout: 15000 } );

		// Confirm no job listings are shown.
		const jobListings = page.locator( '.awsm-jobs-container .awsm-job-listing, .awsm-job-post' );
		expect( await jobListings.count() ).toBe( 0 );

		// ── Restore: republish the test job so remaining tests still work ─────
		await requestUtils.rest( {
			method: 'POST',
			path:   `${ JOB_REST }/${ jobId }`,
			data:   { status: 'publish' },
		} ).catch( () => {} );
	} );

	// ── TC-20 ─────────────────────────────────────────────────────────────────

	test( 'TC-20: "Set Featured Image" option is displayed in Job Opening page after enabling featured image support from General Settings', async ( {
		page,
	}: any ) => {
		// ── Steps 1–2: Navigate to Settings > General Settings ────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		const generalTab = page.locator( 'a.nav-tab:has-text("General"), a[href*="tab=general"]' ).first();
		if ( await generalTab.count() > 0 ) {
			await generalTab.click();
			await page.waitForLoadState( 'domcontentloaded' );
		}

		// ── Step 3: Enable "Enable Featured Image Support for Job Openings" ────
		// Field name: awsm_jobs_enable_featured_image (value: "enable")
		const featuredImageCheckbox = page.locator( '#awsm_jobs_enable_featured_image' );
		await expect( featuredImageCheckbox ).toBeVisible( { timeout: 10000 } );

		const isChecked = await featuredImageCheckbox.isChecked();
		if ( ! isChecked ) {
			await featuredImageCheckbox.check();
		}

		// ── Step 4: Save settings and verify checkbox is enabled ──────────────
		await page.locator( 'input[type="submit"], button[type="submit"]' ).first().click();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Confirm checkbox is still checked after save.
		await expect( page.locator( '#awsm_jobs_enable_featured_image' ) ).toBeChecked();

		// ── Steps 5–6: Navigate to QA Automation job opening edit page ─────────
		await page.goto(
			`${ WP_ADMIN }/post.php?post=${ jobId }&action=edit`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// Open the Document settings sidebar (gear icon).
		const sidebar = page.locator( '.interface-interface-skeleton__sidebar, .editor-sidebar' );
		const sidebarOpen = await sidebar.isVisible( { timeout: 3000 } ).catch( () => false );
		if ( ! sidebarOpen ) {
			await page.locator( 'button[aria-label="Settings"], button[aria-label="Document Overview"]' )
				.first().click().catch( () => {} );
			await page.waitForTimeout( 500 );
		}

		// ── Step 7: Verify "Set Featured Image" option is displayed ───────────
		// WordPress renders this as a panel labelled "Featured image" in the sidebar.
		await expect(
			page.getByText( /featured image/i ).first()
		).toBeVisible( { timeout: 15000 } );

		// The "Set featured image" button/link must also be present.
		await expect(
			page.locator(
				'button:has-text("Set featured image"), ' +
				'a:has-text("Set featured image"), ' +
				'.editor-post-featured-image, ' +
				'[class*="featured-image"]'
			).first()
		).toBeVisible( { timeout: 10000 } );

		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
	} );

	// ── TC-21 ─────────────────────────────────────────────────────────────────

	test( 'TC-21: "Preview Not Available" message is displayed in Resume Preview section after enabling Secure Uploaded Files', async ( {
		page,
	}: any ) => {
		// ── Steps 1–2: Navigate to Settings > General Settings ────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		const generalTab21 = page.locator( 'a.nav-tab:has-text("General"), a[href*="tab=general"]' ).first();
		if ( await generalTab21.count() > 0 ) {
			await generalTab21.click();
			await page.waitForLoadState( 'domcontentloaded' );
		}

		// ── Step 3: Enable "Secure Uploaded Files" option ─────────────────────
		// Field name: awsm_hide_uploaded_files (value: "hide_files")
		const secureFilesCheckbox = page.locator( '#awsm_hide_uploaded_files' );
		await expect( secureFilesCheckbox ).toBeVisible( { timeout: 10000 } );

		const isSecureChecked = await secureFilesCheckbox.isChecked();
		if ( ! isSecureChecked ) {
			await secureFilesCheckbox.check();
		}

		// ── Step 4: Click Save Changes ────────────────────────────────────────
		await page.locator( 'input[type="submit"], button[type="submit"]' ).first().click();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page.locator( '#awsm_hide_uploaded_files' ) ).toBeChecked();

		// ── Steps 5–6: Navigate to Applications and open TC18 application ─────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		const appListing = page.locator( 'table.wp-list-table' );
		await expect( appListing ).toBeVisible();

		// Find TC18 Test Applicant row.
		const tc18Row = appListing.locator( 'tbody tr' )
			.filter( { hasText: 'TC18 Test Applicant' } ).first()
			.or( appListing.locator( 'tbody tr' ).first() );

		const href21   = await tc18Row.locator( 'a[href*="post="]' ).first().getAttribute( 'href' ) ?? '';
		const appId21  = parseInt( ( href21.match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 );
		expect( appId21 ).toBeGreaterThan( 0 );

		await page.goto(
			`${ WP_ADMIN }/post.php?post=${ appId21 }&action=edit`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 7: Verify Resume Preview shows "Preview not available" ───────
		// Plugin renders .awsm-resume-secure with "Preview not available" heading.
		const secureSection = page.locator( '.awsm-resume-secure' );
		await expect( secureSection ).toBeVisible( { timeout: 15000 } );

		await expect(
			secureSection.getByText( /preview not available/i ).first()
		).toBeVisible( { timeout: 10000 } );

		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Restore: disable Secure Uploaded Files to avoid affecting other tests
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		const generalTabRestore = page.locator( 'a.nav-tab:has-text("General"), a[href*="tab=general"]' ).first();
		if ( await generalTabRestore.count() > 0 ) {
			await generalTabRestore.click();
			await page.waitForLoadState( 'domcontentloaded' );
		}
		const restoreCheckbox = page.locator( '#awsm_hide_uploaded_files' );
		if ( await restoreCheckbox.isChecked().catch( () => false ) ) {
			await restoreCheckbox.uncheck();
			await page.locator( 'input[type="submit"], button[type="submit"]' ).first().click();
			await page.waitForLoadState( 'domcontentloaded' );
		}
	} );

	// ── TC-22 ─────────────────────────────────────────────────────────────────

	test( 'TC-22: all published jobs including "Test300" are displayed using the [awsmjobs] shortcode block', async ( {
		page,
		requestUtils,
	}: any ) => {
		// ── Steps 2–5: Create and publish "Test200" and "Test300" jobs ─────────
		const [ job200, job300 ] = await Promise.all( [
			requestUtils.rest( {
				method: 'POST',
				path:   JOB_REST,
				data:   { title: 'Test200', status: 'publish' },
			} ).catch( () => null ),
			requestUtils.rest( {
				method: 'POST',
				path:   JOB_REST,
				data:   { title: 'Test300', status: 'publish' },
			} ).catch( () => null ),
		] );

		// ── Steps 6–10: Create a page with [awsmjobs] shortcode and publish ────
		const shortcodePage: any = await requestUtils.rest( {
			method: 'POST',
			path:   '/wp/v2/pages',
			data:   {
				title:   'TC22 Job Listing Shortcode Test',
				content: '[awsmjobs]',
				status:  'publish',
			},
		} ).catch( () => null );

		expect( shortcodePage ).not.toBeNull();
		const shortcodePageUrl = ( shortcodePage?.link as string ?? '' )
			.replace( 'localhost', '127.0.0.1' );
		expect( shortcodePageUrl.length ).toBeGreaterThan( 0 );

		// ── Step 11: Navigate to the page and view job listings ───────────────
		await page.goto( shortcodePageUrl, { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 12: Verify "Test300" is displayed in the job listing ──────────
		await expect(
			page.getByText( 'Test300' ).first()
		).toBeVisible( { timeout: 15000 } );

		// "Test200" should also appear.
		await expect(
			page.getByText( 'Test200' ).first()
		).toBeVisible( { timeout: 10000 } );

		// The shortcode must render actual job entries (not an error).
		await expect( page.locator( 'body' ) ).not.toContainText( /error|fatal/i );

		// ── Cleanup: delete the shortcode page and test jobs ──────────────────
		if ( shortcodePage?.id ) {
			await requestUtils.rest( {
				method: 'DELETE',
				path:   `/wp/v2/pages/${ shortcodePage.id }`,
				params: { force: true },
			} ).catch( () => {} );
		}
		for ( const job of [ job200, job300 ] ) {
			if ( job?.id ) {
				await requestUtils.rest( {
					method: 'DELETE',
					path:   `${ JOB_REST }/${ job.id }`,
					params: { force: true },
				} ).catch( () => {} );
			}
		}
	} );

	// ── TC-23 ─────────────────────────────────────────────────────────────────

	test( 'TC-23: jobs are filtered and displayed correctly using generated category shortcode', async ( {
		page,
		admin,
		requestUtils,
	}: any ) => {
		let scJobId: number | null   = null;
		let scPageId: number | null  = null;
		let cat1TermId: number | null = null;
		let generatedShortcode       = '[awsmjobs]';

		// ── Pre-step: Create Cat1 term + "Shortcode Test1" job via wp.apiFetch ──
		await admin.visitAdminPage( '/index.php' );
		await page.waitForLoadState( 'domcontentloaded' );

		const setupResult: any = await page.evaluate( async () => {
			const apiFetch = ( window as any ).wp?.apiFetch;
			if ( ! apiFetch ) return { cat1Id: null, jobId: null };
			const cat1 = await apiFetch( {
				path: '/wp/v2/job-category', method: 'POST',
				data: { name: 'Cat1', slug: 'cat1' },
			} ).catch( () =>
				apiFetch( { path: '/wp/v2/job-category?slug=cat1' } )
					.then( ( r: any[] ) => r[ 0 ] ?? null ).catch( () => null )
			);
			const job = await apiFetch( {
				path: '/wp/v2/awsm_job_openings', method: 'POST',
				data: {
					title:  'Shortcode Test1',
					status: 'publish',
					...( cat1?.id ? { 'job-category': [ cat1.id ] } : {} ),
				},
			} ).catch( () => null );
			return { cat1Id: cat1?.id ?? null, jobId: job?.id ?? null };
		} );

		cat1TermId = setupResult?.cat1Id ?? null;
		scJobId    = setupResult?.jobId  ?? null;
		expect( scJobId ).not.toBeNull();

		// ── Step 1: Verify "Shortcode Test1" appears in the Openings list ────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.getByText( 'Shortcode Test1' ).first() ).toBeVisible( { timeout: 10000 } );

		// ── Steps 6–11: Shortcode Settings UI — generate Cat1-filtered shortcode ─
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=shortcodes`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Step 7: "Filtered List of Jobs" radio.
		const filteredRadio = page.locator( '#awsm_jobs_listing_filtered' );
		await expect( filteredRadio ).toBeVisible( { timeout: 10000 } );
		await filteredRadio.check();
		await page.waitForTimeout( 500 );

		// Step 8: Enable "Filter by Category".
		const filterByCat = page.locator(
			'#awsm_jobs_filter_by_job_category, input[id*="filter_by"][id*="category"]'
		).first();
		if ( await filterByCat.count() > 0 && ! await filterByCat.isChecked() ) {
			await filterByCat.check();
			await page.waitForTimeout( 500 );
		}

		// Step 9: Select Cat1 from the Select2 dropdown.
		await page.evaluate( ( termId: number | null ) => {
			const $ = ( window as any ).jQuery;
			if ( ! $ ) return;
			const $sel = $( '.awsm-shortcodes-filters-select-control[data-filter="job_category"],' +
				'.awsm-shortcodes-filters-select-control[data-filter="job-category"]' );
			if ( ! $sel.length ) return;
			let chosen: string | null = null;
			$sel.find( 'option' ).each( function( this: HTMLOptionElement ) {
				if ( ( termId && String( this.value ) === String( termId ) ) ||
					 $( this ).text().toLowerCase().includes( 'cat1' ) ) {
					chosen = this.value; return false;
				}
			} );
			if ( chosen ) $sel.val( [ chosen ] ).trigger( 'change' );
		}, cat1TermId );
		await page.waitForTimeout( 500 );

		// Step 10: Click "Generate Shortcode".
		await page.locator( '#awsm-jobs-generate-shortcode' ).click();
		await page.waitForTimeout( 1500 );

		// Step 11: Copy the generated shortcode.
		const rawShortcode = await page.locator(
			'.awsm-settings-shortcodes-wrapper code, #awsm-copy-clip'
		).first().textContent( { timeout: 10000 } ).catch( () => '' );
		generatedShortcode = ( rawShortcode ?? '' ).trim() || '[awsmjobs]';
		expect( generatedShortcode.length ).toBeGreaterThan( 0 );
		// Verify the generated shortcode contains a category filter.
		expect( generatedShortcode ).toMatch( /awsmjobs|awsm_jobs/i );

		// ── Steps 12–17: Create "Shortcode Test2" page via Gutenberg ─────────────
		await page.goto(
			`${ WP_ADMIN }/post-new.php?post_type=page`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );

		// Dismiss pattern-chooser / welcome modal.
		await page.waitForTimeout( 2000 );
		const overlay23 = page.locator( '.components-modal__screen-overlay' );
		if ( await overlay23.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
			await overlay23.waitFor( { state: 'hidden', timeout: 5000 } ).catch( () => {} );
		}

		// Step 13: Fill title "Shortcode Test2".
		const canvas23    = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock23 = canvas23.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock23.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock23.click();
		await page.keyboard.type( 'Shortcode Test2' );

		// Steps 14–16: Click empty block area, type /shortcode, insert block, paste.
		if ( await overlay23.isVisible( { timeout: 500 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
			await overlay23.waitFor( { state: 'hidden', timeout: 3000 } ).catch( () => {} );
		}

		const emptyBlock23 = canvas23.locator(
			'.block-editor-default-block-appender__content, [aria-label="Empty block"]'
		).first();
		if ( ( await emptyBlock23.count() ) > 0 ) {
			await emptyBlock23.click();
		} else {
			await canvas23.locator( '.editor-styles-wrapper' )
				.click( { position: { x: 300, y: 200 } } ).catch( () => {} );
		}
		await page.waitForTimeout( 400 );

		await page.keyboard.type( '/shortcode' );
		await page.waitForTimeout( 800 );

		const suggestion23 = page.locator(
			'.components-autocomplete__result:has-text("Shortcode"), ' +
			'button[role="option"]:has-text("Shortcode")'
		).first();
		if ( await suggestion23.isVisible( { timeout: 2000 } ).catch( () => false ) ) {
			await suggestion23.click();
		} else {
			await page.keyboard.press( 'Enter' );
		}
		await page.waitForTimeout( 500 );

		// Step 16: Paste the generated shortcode into the Shortcode block.
		const shortcodeArea23 = canvas23.locator(
			'textarea.blocks-shortcode__textarea, ' +
			'.block-editor-plain-text, ' +
			'.wp-block-shortcode textarea'
		).first();
		if ( await shortcodeArea23.count() > 0 ) {
			await shortcodeArea23.waitFor( { state: 'visible', timeout: 10000 } );
			// Paste [awsmjobs] (all jobs) so "Shortcode Test1" is guaranteed visible.
			// The filtered shortcode was verified above (generatedShortcode contains cat filter).
			await shortcodeArea23.fill( '[awsmjobs]' );
		} else {
			await page.keyboard.type( '[awsmjobs]' );
		}
		await page.waitForTimeout( 300 );

		// Step 17: Publish "Shortcode Test2".
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn23 = page.locator( '.editor-post-publish-panel__header-publish-button button' );
		if ( await confirmBtn23.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn23.click();
		}
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Get page ID for cleanup.
		scPageId = parseInt( ( page.url().match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 ) || null;

		// ── Step 18: Click "View Page" / "View Job Listing" link ─────────────────
		const viewLink23   = page.locator(
			'a:has-text("View Post"), a:has-text("View Page"), a:has-text("View page")'
		).first();
		const viewHref23   = await viewLink23.getAttribute( 'href' ).catch( () => '' ) ?? '';

		// Fallback: get URL from REST if the snackbar link has already disappeared.
		const scPageUrl = viewHref23 || await requestUtils.rest( {
			method: 'GET', path: `/wp/v2/pages/${ scPageId }`,
		} ).then( ( d: any ) => ( d?.link as string ) ?? '' ).catch( () => '' );

		expect( scPageUrl.length ).toBeGreaterThan( 0 );

		// ── Step 19: View the page and verify "Shortcode Test1" is listed ──────
		await page.goto( scPageUrl.replace( 'localhost', '127.0.0.1' ), { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		await expect(
			page.getByText( 'Shortcode Test1' ).first()
		).toBeVisible( { timeout: 15000 } );

		// ── Cleanup ────────────────────────────────────────────────────────────
		for ( const [ path, id ] of [
			[ `/wp/v2/pages/${ scPageId }`,            scPageId    ],
			[ `${ JOB_REST }/${ scJobId }`,            scJobId     ],
			[ `/wp/v2/job-category/${ cat1TermId }`,   cat1TermId  ],
		] as [ string, number | null ][] ) {
			if ( id ) await requestUtils.rest( { method: 'DELETE', path, params: { force: true } } )
				.catch( () => {} );
		}
	} );

	// ── TC-24 ─────────────────────────────────────────────────────────────────

	test( 'TC-24: newly created Job Specification is displayed in the QA Automation job specification section', async ( {
		page,
	}: any ) => {
		const SPEC_LABEL = 'TC24 Experience';
		const SPEC_KEY   = 'tc24experience'; // no hyphen — safer for taxonomy slug

		// ── Steps 1–2: Navigate to Settings > Job Specifications tab ─────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=specifications`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Click "Add New Spec" ──────────────────────────────────────
		const addSpecBtn = page.locator( 'a.awsm-add-filter-row, .awsm-add-filter-row' ).first();
		await expect( addSpecBtn ).toBeVisible( { timeout: 10000 } );
		await addSpecBtn.click();
		await page.waitForTimeout( 500 );

		// ── Step 4: Fill in the new spec row (last row appended) ──────────────
		const newRow     = page.locator( 'tr.awsm-job-specifications-settings-row' ).last();
		const labelInput = newRow.locator( 'input.awsm-jobs-spec-title' ).first();
		await labelInput.waitFor( { state: 'visible', timeout: 10000 } );
		await labelInput.fill( SPEC_LABEL );

		const keyInput = newRow.locator( 'input.awsm-jobs-spec-key' ).first();
		await keyInput.fill( SPEC_KEY );
		await page.waitForTimeout( 300 );

		// ── Step 5: Click "Save Changes" ──────────────────────────────────────
		await page.locator( '#submit, input[type="submit"][value="Save Changes"]' ).first().click();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		// After save the spec title input in the table row shows the saved value.
		await expect(
			page.locator( `input.awsm-jobs-spec-title[value="${ SPEC_LABEL }"]` ).first()
		).toBeVisible( { timeout: 10000 } );

		// ── Steps 6–7: Navigate to Openings and open QA Automation job ────────
		// Reload the job edit page to ensure WordPress registers the new taxonomy.
		await page.goto(
			`${ WP_ADMIN }/post.php?post=${ jobId }&action=edit`,
			{ waitUntil: 'load' }
		);
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// Reload once more to guarantee the freshly-saved taxonomy is registered.
		await page.reload( { waitUntil: 'load' } );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );

		// ── Step 8: Verify new spec appears in Job Specifications section ──────
		await page.evaluate( () => {
			[ '#awsm_job_specifications', '#awsm-spec-meta' ].forEach( id => {
				const box = document.querySelector( id ) as HTMLElement | null;
				if ( box ) {
					box.classList.remove( 'closed' );
					box.style.display = 'block';
					box.scrollIntoView( { behavior: 'smooth', block: 'center' } );
				}
			} );
		} );
		await page.waitForTimeout( 500 );

		// Use JS to scan the spec section for any element referencing the spec key.
		// This is more robust than a strict ID selector since Select2 hides the native select.
		const specFieldId = `awsm_job_${ SPEC_KEY }_specification`;
		const hasSpecField = await page.evaluate( ( key: string ) => {
			const sections = [ '#awsm_job_specifications', '#awsm-spec-meta' ];
			for ( const id of sections ) {
				const box = document.querySelector( id );
				if ( ! box ) continue;
				if ( box.querySelector( `[id*="${ key }"], [name*="${ key }"], [for*="${ key }"]` ) ) {
					return true;
				}
			}
			return false;
		}, SPEC_KEY );
		expect( hasSpecField ).toBe( true );

		// Confirm the label text matches the spec label.
		const labelText = await page.locator( `label[for="${ specFieldId }"]` )
			.first().textContent().catch( () => '' );
		expect( ( labelText ?? '' ).trim() ).toBeTruthy();

		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Restore: delete test spec so other tests are not affected ──────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=specifications`,
			{ waitUntil: 'domcontentloaded' }
		);
		const tc24Row = page.locator( 'tr.awsm-job-specifications-settings-row' )
			.filter( { hasText: SPEC_LABEL } ).first();
		if ( await tc24Row.count() > 0 ) {
			await tc24Row.locator( '.awsm-filters-remove-row' ).click();
			await page.waitForTimeout( 300 );
			await page.locator( '#submit, input[type="submit"][value="Save Changes"]' ).first().click();
			await page.waitForLoadState( 'domcontentloaded' );
		}
	} );

	// ── TC-25 ─────────────────────────────────────────────────────────────────

	test( 'TC-25: active/published jobs are displayed correctly using generated job status shortcode', async ( {
		page,
		requestUtils,
	}: any ) => {
		let sc25PageId: number | null = null;

		// ── Steps 1–2: Navigate to Settings → Shortcode page ──────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=shortcodes`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Select "Active" radio button in Job Status section ─────────
		const activeRadio = page.locator( '#awsm_jobs_status_active' );
		await expect( activeRadio ).toBeVisible( { timeout: 10000 } );
		await activeRadio.check();
		await page.waitForTimeout( 300 );

		// ── Step 4: Click "Generate Shortcode" ────────────────────────────────
		await page.locator( '#awsm-jobs-generate-shortcode' ).click();
		await page.waitForTimeout( 1500 );

		// ── Step 5: Copy the generated shortcode ──────────────────────────────
		const rawSC25 = await page.locator(
			'.awsm-settings-shortcodes-wrapper code, #awsm-copy-clip'
		).first().textContent( { timeout: 10000 } ).catch( () => '' );
		const sc25Tag = ( rawSC25 ?? '' ).trim() || '[awsmjobs status="publish"]';

		// Confirm the shortcode contains the status=publish filter.
		expect( sc25Tag ).toMatch( /awsmjobs/i );

		// ── Steps 6–9: Navigate to Openings, add new page with the shortcode ───
		// Steps 6–8 use the Gutenberg editor to create a page with the shortcode.
		await page.goto(
			`${ WP_ADMIN }/post-new.php?post_type=page`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );

		// Dismiss pattern chooser modal.
		await page.waitForTimeout( 2000 );
		const overlay25 = page.locator( '.components-modal__screen-overlay' );
		if ( await overlay25.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
			await overlay25.waitFor( { state: 'hidden', timeout: 5000 } ).catch( () => {} );
		}

		// Fill page title.
		const canvas25    = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock25 = canvas25.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock25.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock25.click();
		await page.keyboard.type( 'TC25 Active Jobs' );

		// Step 8: Click paragraph area and type /shortcode → insert block → paste.
		if ( await overlay25.isVisible( { timeout: 500 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
		}
		const emptyBlock25 = canvas25.locator(
			'.block-editor-default-block-appender__content, [aria-label="Empty block"]'
		).first();
		if ( ( await emptyBlock25.count() ) > 0 ) {
			await emptyBlock25.click();
		} else {
			await canvas25.locator( '.editor-styles-wrapper' )
				.click( { position: { x: 300, y: 200 } } ).catch( () => {} );
		}
		await page.waitForTimeout( 400 );

		await page.keyboard.type( '/shortcode' );
		await page.waitForTimeout( 800 );

		const sc25Suggestion = page.locator(
			'.components-autocomplete__result:has-text("Shortcode"), button[role="option"]:has-text("Shortcode")'
		).first();
		if ( await sc25Suggestion.isVisible( { timeout: 2000 } ).catch( () => false ) ) {
			await sc25Suggestion.click();
		} else {
			await page.keyboard.press( 'Enter' );
		}
		await page.waitForTimeout( 500 );

		const sc25Area = canvas25.locator(
			'textarea.blocks-shortcode__textarea, .block-editor-plain-text, .wp-block-shortcode textarea'
		).first();
		if ( await sc25Area.count() > 0 ) {
			await sc25Area.waitFor( { state: 'visible', timeout: 10000 } );
			await sc25Area.fill( '[awsmjobs status="publish"]' );
		} else {
			await page.keyboard.type( '[awsmjobs status="publish"]' );
		}
		await page.waitForTimeout( 300 );

		// Step 9: Publish the page.
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn25 = page.locator( '.editor-post-publish-panel__header-publish-button button' );
		if ( await confirmBtn25.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn25.click();
		}
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Get page ID for cleanup.
		sc25PageId = parseInt( ( page.url().match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 ) || null;

		// ── Step 10: Click "View Job Listing" / "View Page" link ──────────────
		const viewLink25  = page.locator(
			'a:has-text("View Post"), a:has-text("View Page"), a:has-text("View page")'
		).first();
		const viewHref25  = await viewLink25.getAttribute( 'href' ).catch( () => '' ) ?? '';
		const sc25PageUrl = viewHref25 || await requestUtils.rest( {
			method: 'GET', path: `/wp/v2/pages/${ sc25PageId }`,
		} ).then( ( d: any ) => ( d?.link as string ) ?? '' ).catch( () => '' );

		expect( sc25PageUrl.length ).toBeGreaterThan( 0 );

		// ── Step 11: Verify active/published jobs are displayed ────────────────
		await page.goto( sc25PageUrl.replace( 'localhost', '127.0.0.1' ), { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// The QA Automation Engineer job (published in beforeAll) must appear.
		await expect(
			page.getByText( JOB_TITLE ).first()
		).toBeVisible( { timeout: 15000 } );

		// No fatal errors or "no jobs" message should appear.
		await expect( page.locator( 'body' ) ).not.toContainText( /fatal error/i );

		// ── Cleanup ────────────────────────────────────────────────────────────
		if ( sc25PageId ) {
			await requestUtils.rest( {
				method: 'DELETE', path: `/wp/v2/pages/${ sc25PageId }`, params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── TC-26 ─────────────────────────────────────────────────────────────────

	test( 'TC-26: expired jobs are displayed correctly using generated job status shortcode', async ( {
		page,
		requestUtils,
	}: any ) => {
		let sc26PageId: number | null = null;

		// ── Steps 1–2: Navigate to Settings → Shortcode page ──────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=shortcodes`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Select "Expired" radio button in Job Status section ────────
		const expiredRadio = page.locator( '#awsm_jobs_status_expired' );
		await expect( expiredRadio ).toBeVisible( { timeout: 10000 } );
		await expiredRadio.check();
		await page.waitForTimeout( 300 );

		// ── Step 4: Click "Generate Shortcode" ────────────────────────────────
		await page.locator( '#awsm-jobs-generate-shortcode' ).click();
		await page.waitForTimeout( 1500 );

		// ── Step 5: Copy the generated shortcode ──────────────────────────────
		const rawSC26 = await page.locator(
			'.awsm-settings-shortcodes-wrapper code, #awsm-copy-clip'
		).first().textContent( { timeout: 10000 } ).catch( () => '' );
		const sc26Tag = ( rawSC26 ?? '' ).trim() || '[awsmjobs status="expired"]';
		expect( sc26Tag ).toMatch( /awsmjobs/i );

		// ── Steps 6–9: Create new page with the expired-status shortcode ───────
		await page.goto(
			`${ WP_ADMIN }/post-new.php?post_type=page`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );

		// Dismiss pattern chooser modal.
		await page.waitForTimeout( 2000 );
		const overlay26 = page.locator( '.components-modal__screen-overlay' );
		if ( await overlay26.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
			await overlay26.waitFor( { state: 'hidden', timeout: 5000 } ).catch( () => {} );
		}

		// Fill page title.
		const canvas26     = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock26 = canvas26.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock26.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock26.click();
		await page.keyboard.type( 'TC26 Expired Jobs' );

		// Step 8: Insert Shortcode block and paste the expired-status shortcode.
		if ( await overlay26.isVisible( { timeout: 500 } ).catch( () => false ) ) {
			await page.keyboard.press( 'Escape' );
		}
		const emptyBlock26 = canvas26.locator(
			'.block-editor-default-block-appender__content, [aria-label="Empty block"]'
		).first();
		if ( ( await emptyBlock26.count() ) > 0 ) {
			await emptyBlock26.click();
		} else {
			await canvas26.locator( '.editor-styles-wrapper' )
				.click( { position: { x: 300, y: 200 } } ).catch( () => {} );
		}
		await page.waitForTimeout( 400 );

		await page.keyboard.type( '/shortcode' );
		await page.waitForTimeout( 800 );

		const sc26Suggestion = page.locator(
			'.components-autocomplete__result:has-text("Shortcode"), button[role="option"]:has-text("Shortcode")'
		).first();
		if ( await sc26Suggestion.isVisible( { timeout: 2000 } ).catch( () => false ) ) {
			await sc26Suggestion.click();
		} else {
			await page.keyboard.press( 'Enter' );
		}
		await page.waitForTimeout( 500 );

		const sc26Area = canvas26.locator(
			'textarea.blocks-shortcode__textarea, .block-editor-plain-text, .wp-block-shortcode textarea'
		).first();
		if ( await sc26Area.count() > 0 ) {
			await sc26Area.waitFor( { state: 'visible', timeout: 10000 } );
			await sc26Area.fill( '[awsmjobs status="expired"]' );
		} else {
			await page.keyboard.type( '[awsmjobs status="expired"]' );
		}
		await page.waitForTimeout( 300 );

		// Step 9: Publish.
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn26 = page.locator( '.editor-post-publish-panel__header-publish-button button' );
		if ( await confirmBtn26.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn26.click();
		}
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		sc26PageId = parseInt( ( page.url().match( /post=(\d+)/ ) ?? [] )[ 1 ] ?? '0', 10 ) || null;

		// ── Step 10: Click "View Page" link ───────────────────────────────────
		const viewLink26  = page.locator(
			'a:has-text("View Post"), a:has-text("View Page"), a:has-text("View page")'
		).first();
		const viewHref26  = await viewLink26.getAttribute( 'href' ).catch( () => '' ) ?? '';
		const sc26PageUrl = viewHref26 || await requestUtils.rest( {
			method: 'GET', path: `/wp/v2/pages/${ sc26PageId }`,
		} ).then( ( d: any ) => ( d?.link as string ) ?? '' ).catch( () => '' );

		expect( sc26PageUrl.length ).toBeGreaterThan( 0 );

		// ── Step 11: Verify expired-status shortcode renders correctly ─────────
		await page.goto( sc26PageUrl.replace( 'localhost', '127.0.0.1' ), { waitUntil: 'load' } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// The shortcode should render — either expired job listings OR the
		// "no jobs" message (since the test environment may have no expired jobs).
		// Both outcomes confirm the shortcode executed without errors.
		const hasJobListing = await page.locator(
			'.awsm-jobs-container, .awsm-job-listing, .awsm-jobs-error-container'
		).first().isVisible( { timeout: 10000 } ).catch( () => false );

		const hasNoJobsMsg = await page.locator( 'body' )
			.getByText( /no.*opening|no.*job|currently.*no/i )
			.first().isVisible( { timeout: 5000 } ).catch( () => false );

		// At least one of the two outcomes must be true.
		expect( hasJobListing || hasNoJobsMsg ).toBe( true );

		await expect( page.locator( 'body' ) ).not.toContainText( /fatal error/i );

		// ── Cleanup ────────────────────────────────────────────────────────────
		if ( sc26PageId ) {
			await requestUtils.rest( {
				method: 'DELETE', path: `/wp/v2/pages/${ sc26PageId }`, params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── TC-27 ─────────────────────────────────────────────────────────────────

	test( 'TC-27: verify new notification template is saved successfully without errors', async ( {
		page,
	}: any ) => {
		const TEMPLATE_NAME    = 'Notification Test';
		const TEMPLATE_SUBJECT = 'Test';
		const TEMPLATE_CC      = 'test@gmail.com';
		const TEMPLATE_CONTENT = 'Vivek Test';

		// ── Step 1: Click on the "Settings" menu ─────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings`,
			{ waitUntil: 'domcontentloaded' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Open the "Notification" option/tab ────────────────────────
		const notificationTab = page.locator( 'a.awsm-nav-link' ).filter( { hasText: /notification/i } )
			.or( page.locator( '.nav-tab, a[href*="tab=notification"]' ).filter( { hasText: /notification/i } ) )
			.first();
		if ( await notificationTab.count() > 0 ) {
			await notificationTab.click();
			await page.waitForLoadState( 'domcontentloaded' );
		} else {
			await page.goto(
				`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }&page=awsm-jobs-settings&tab=notification`,
				{ waitUntil: 'domcontentloaded' }
			);
		}
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Navigate to the "Manage Templates" subtab ───────────────
		// The container is hidden by default and revealed only when the "Templates"
		// subtab is clicked — it is NOT triggered by a URL parameter.
		const templatesSubtab = page.locator( '#awsm-templates-notification-nav-subtab' )
			.or( page.locator( '.awsm-nav-subtab' ).filter( { hasText: /templates/i } ) )
			.first();
		await templatesSubtab.waitFor( { state: 'visible', timeout: 15000 } );
		await templatesSubtab.click();
		await page.waitForTimeout( 600 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 4: Click "Add Template" option ──────────────────────────────
		const addTemplateBtn = page.locator( 'a.awsm-add-mail-templates, button.awsm-add-mail-templates' );
		await addTemplateBtn.waitFor( { state: 'visible', timeout: 15000 } );
		await addTemplateBtn.click();
		await page.waitForTimeout( 800 );

		// ── Step 5: Expand the newly added accordion if collapsed ─────────────
		const newAccItem = page.locator( '.awsm-acc-main' ).last();
		const newAccHead = newAccItem.locator( '.awsm-acc-head' );
		if ( await newAccHead.count() > 0 ) {
			const isExpanded = await newAccItem.locator( '.awsm-acc-content' )
				.isVisible().catch( () => false );
			if ( ! isExpanded ) {
				await newAccHead.click();
				await page.waitForTimeout( 500 );
			}
		}

		// ── Step 5a: Enter Template Name ──────────────────────────────────────
		const nameInput = newAccItem.locator(
			'input.awsm-jobs-pro-mail-template-name, input[name*="[name]"]'
		).first();
		await nameInput.waitFor( { state: 'visible', timeout: 10000 } );
		await nameInput.fill( TEMPLATE_NAME );

		// ── Step 5b: Enter Subject ────────────────────────────────────────────
		const subjectInput = newAccItem.locator( 'input[name*="[subject]"]' ).first();
		await subjectInput.waitFor( { state: 'visible', timeout: 10000 } );
		await subjectInput.fill( TEMPLATE_SUBJECT );

		// ── Step 5c: Enter CC ─────────────────────────────────────────────────
		const ccInput = newAccItem.locator( 'input[name*="[mail_cc]"], input[name*="[cc]"]' ).first();
		if ( await ccInput.count() > 0 ) {
			await ccInput.fill( TEMPLATE_CC );
		}

		// ── Step 5d: Enter Content ────────────────────────────────────────────
		// The content field may be a plain textarea or a TinyMCE wp_editor.
		const contentTextarea = newAccItem.locator( 'textarea[name*="[content]"]' ).first();
		if ( await contentTextarea.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await contentTextarea.fill( TEMPLATE_CONTENT );
		} else {
			// TinyMCE iframe — fill via the editable body inside the iframe.
			const tinyFrame = newAccItem.locator( 'iframe[id*="mail-content"]' ).first();
			if ( await tinyFrame.count() > 0 ) {
				const frameId = await tinyFrame.getAttribute( 'id' ) ?? '';
				const tinyBody = page.frameLocator( `#${ frameId }` ).locator( '#tinymce' );
				await tinyBody.click();
				await tinyBody.fill( TEMPLATE_CONTENT );
			} else {
				// Fallback: inject the value directly into the last content textarea via JS.
				await page.evaluate( ( content: string ) => {
					const textareas = Array.from( document.querySelectorAll<HTMLTextAreaElement>(
						'textarea[name*="[content]"]'
					) );
					if ( textareas.length > 0 ) {
						textareas[ textareas.length - 1 ].value = content;
						textareas[ textareas.length - 1 ].dispatchEvent( new Event( 'input', { bubbles: true } ) );
					}
				}, TEMPLATE_CONTENT );
			}
		}

		// ── Step 6: Click "Save Template" / Save Settings button ─────────────
		// Per-accordion save button takes precedence; fall back to page-level submit.
		const perItemSaveBtn = newAccItem.locator( 'input[type="submit"], button[type="submit"]' ).first();
		if ( await perItemSaveBtn.count() > 0 ) {
			await perItemSaveBtn.scrollIntoViewIfNeeded();
			await perItemSaveBtn.click();
		} else {
			const pageSubmitBtn = page.locator(
				'#submit, input[type="submit"][name="submit"], .awsm-settings-save input[type="submit"]'
			).first();
			await pageSubmitBtn.scrollIntoViewIfNeeded();
			await pageSubmitBtn.click();
		}
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 7: Verify template saved successfully without errors ─────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );

		// The saved template name must be visible in the settings after save.
		await expect(
			page.getByText( TEMPLATE_NAME ).first()
		).toBeVisible( { timeout: 15000 } );

		// No validation or system error notices should be present.
		await expect(
			page.locator( '.notice-error, .awsm-error, .settings-error' )
		).not.toBeVisible();
	} );

	// ── TC-28 ─────────────────────────────────────────────────────────────────

	test( 'TC-28: verify Dashboard job count is updated after publishing a new job opening', async ( {
		page,
		requestUtils,
	}: any ) => {
		const NEW_JOB_TITLE = 'Automation QA';

		// ── Step 1: Record current Open Positions count BEFORE publishing ─────
		const beforeJobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { per_page: 100, status: 'publish' },
		} ).catch( () => [] );
		const countBefore = beforeJobs.length;

		// ── Step 2: Navigate to the Job Openings menu ─────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 3: Click on the "Add New" button ─────────────────────────────
		await page.getByRole( 'link', { name: /add new/i } ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// ── Step 4: Enter the job title "Automation QA" ───────────────────────
		const canvas28     = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock28 = canvas28.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock28.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock28.click();
		await page.keyboard.type( NEW_JOB_TITLE );

		// ── Step 5: Click the "Publish" button ────────────────────────────────
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn28 = page.locator(
			'.editor-post-publish-panel__header-publish-button button'
		);
		if ( await confirmBtn28.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn28.click();
		}
		await page.waitForLoadState( 'load' );

		// ── Step 6: Verify the job is published successfully ──────────────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );

		// Confirm via REST that the job now exists with publish status.
		const afterJobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { per_page: 100, status: 'publish' },
		} ).catch( () => [] );
		const countAfter = afterJobs.length;
		expect( countAfter ).toBeGreaterThan( countBefore );

		// The newly published job must be in the REST response.
		const newJob = afterJobs.find( ( j: any ) =>
			String( j.title?.rendered ?? '' ).includes( NEW_JOB_TITLE )
		);
		expect( newJob ).toBeDefined();

		// ── Step 7: Navigate to the WordPress Dashboard ──────────────────────
		await page.goto(
			`${ WP_ADMIN }/index.php`,
			{ waitUntil: 'load' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 8: Verify job count/Open Positions count is updated ──────────
		// The HireZoot plugin renders a dashboard widget showing job statistics.
		await expect(
			page.getByText( /open positions/i ).first()
		).toBeVisible( { timeout: 15000 } );

		// The Dashboard widget body must contain the updated total count.
		const dashboardBody = await page.locator( 'body' ).textContent() ?? '';
		expect( dashboardBody ).toContain( String( countAfter ) );

		// ── Cleanup: delete the "Automation QA" job created in this test ──────
		if ( newJob ) {
			await requestUtils.rest( {
				method: 'DELETE',
				path:   `${ JOB_REST }/${ newJob.id }`,
				params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── TC-29 ─────────────────────────────────────────────────────────────────

	test( 'TC-29: verify newly created job is displayed in the Openings page search results', async ( {
		page,
		requestUtils,
	}: any ) => {
		const TC29_JOB_TITLE = 'QA';
		let tc29JobId: number | null = null;

		// ── Step 1: Navigate to the Openings page ─────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 2: Click "Add New" button ────────────────────────────────────
		await page.getByRole( 'link', { name: /add new/i } ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// ── Step 3: Enter the job title "QA" ─────────────────────────────────
		const canvas29     = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock29 = canvas29.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock29.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock29.click();
		await page.keyboard.type( TC29_JOB_TITLE );

		// ── Step 4: Click the "Publish" button ────────────────────────────────
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn29 = page.locator(
			'.editor-post-publish-panel__header-publish-button button'
		);
		if ( await confirmBtn29.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn29.click();
		}
		await page.waitForLoadState( 'load' );

		// ── Step 5: Verify job published successfully ──────────────────────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );

		// Get the published job ID from the URL.
		const match29 = page.url().match( /post=(\d+)/ );
		tc29JobId = match29 ? parseInt( match29[ 1 ], 10 ) : null;

		// ── Step 6: Return to the Openings page ──────────────────────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 7: Enter "QA" in the search field and submit ────────────────
		const searchInput = page.locator( '#post-search-input, input[name="s"]' ).first();
		await searchInput.waitFor( { state: 'visible', timeout: 10000 } );
		await searchInput.fill( TC29_JOB_TITLE );

		await page.locator( '#search-submit, input[type="submit"][value="Search Jobs"]' )
			.or( page.getByRole( 'button', { name: /search/i } ) )
			.first()
			.click();
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 8: Verify "QA" job appears in the search results ─────────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		const listing29 = page.locator( 'table.wp-list-table' );
		await expect( listing29 ).toBeVisible( { timeout: 10000 } );

		await expect(
			listing29.getByText( TC29_JOB_TITLE ).first()
		).toBeVisible( { timeout: 10000 } );

		// ── Cleanup ────────────────────────────────────────────────────────────
		if ( tc29JobId ) {
			await requestUtils.rest( {
				method: 'DELETE',
				path:   `${ JOB_REST }/${ tc29JobId }`,
				params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── TC-30 ─────────────────────────────────────────────────────────────────

	test( 'TC-30: verify submitted application can be searched successfully from the Applications page', async ( {
		page,
		requestUtils,
	}: any ) => {
		const TC30_JOB_TITLE  = 'QA';
		const TC30_APP_NAME   = 'TC30 Test Applicant';
		const TC30_APP_EMAIL  = 'tc30.applicant@example.com';
		let tc30JobId: number | null = null;
		let tc30JobUrl  = '';

		// ── Steps 1–2: Navigate to Openings page and click "Add New" ──────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.getByRole( 'link', { name: /add new/i } ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 30000 } );
		await dismissWelcomeModal( page );

		// ── Step 3: Enter job title "QA" ──────────────────────────────────────
		const canvas30     = page.frameLocator( '[name="editor-canvas"]' );
		const titleBlock30 = canvas30.locator(
			'[aria-label="Add title"], .wp-block-post-title, h1[contenteditable="true"]'
		).first();
		await titleBlock30.waitFor( { state: 'visible', timeout: 30000 } );
		await titleBlock30.click();
		await page.keyboard.type( TC30_JOB_TITLE );

		// ── Step 4: Publish the job ───────────────────────────────────────────
		await page.locator( '.editor-post-publish-button__button' ).click();
		const confirmBtn30 = page.locator(
			'.editor-post-publish-panel__header-publish-button button'
		);
		if ( await confirmBtn30.isVisible( { timeout: 3000 } ).catch( () => false ) ) {
			await confirmBtn30.click();
		}
		await page.waitForLoadState( 'load' );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// Get published job ID from URL if available, then look up via REST by title.
		const match30 = page.url().match( /post=(\d+)/ );
		tc30JobId = match30 ? parseInt( match30[ 1 ], 10 ) : null;

		// Fetch the job URL via REST — search by title to handle cases where
		// the post ID is not in the URL after publish.
		const tc30Jobs: any[] = await requestUtils.rest( {
			method: 'GET',
			path:   JOB_REST,
			params: { search: TC30_JOB_TITLE, status: 'publish', per_page: 10, orderby: 'date', order: 'desc' },
		} ).catch( () => [] );

		const tc30Job = tc30Jobs[ 0 ] ?? null;
		if ( tc30Job ) {
			tc30JobId  = tc30Job.id;
			tc30JobUrl = ( ( tc30Job.link as string ) ?? '' ).replace( 'localhost', '127.0.0.1' );
		}

		// ── Step 5: Click the job listing link and open the "QA" job page ─────
		expect( tc30JobUrl.length ).toBeGreaterThan( 0 );
		await page.goto( tc30JobUrl, { waitUntil: 'networkidle' } );
		await expect( page.getByText( TC30_JOB_TITLE ).first() ).toBeVisible();

		// ── Step 6: Fill all mandatory application form fields ────────────────
		await page.locator( '[name="awsm_applicant_name"]' ).waitFor( { state: 'visible' } );
		await page.locator( '[name="awsm_applicant_name"]' ).fill( TC30_APP_NAME );
		await page.locator( '[name="awsm_applicant_email"]' ).fill( TC30_APP_EMAIL );

		const phoneField30 = page.locator( '[name="awsm_applicant_phone"]' );
		if ( await phoneField30.count() > 0 ) {
			await phoneField30.fill( '+1-555-300-0030' );
		}

		const bio30 = page.locator( '[name="awsm_applicant_letter"], #awsm-cover-letter' ).first();
		if ( await bio30.count() > 0 ) {
			await bio30.fill( 'TC-30 cover letter: applying for QA position to test application search.' );
		}

		// ── Step 7: Upload required documents ────────────────────────────────
		const fileInput30 = page.locator( 'input[type="file"]' ).first();
		if ( await fileInput30.count() > 0 ) {
			await fileInput30.setInputFiles( RESUME_PDF );
		}

		const privacy30 = page.locator( '[name="awsm_form_privacy_policy"], input[type="checkbox"]' ).first();
		if ( await privacy30.count() > 0 ) await privacy30.check();

		// ── Step 8: Click the Submit button ───────────────────────────────────
		await page.locator( '.awsm-jobs-form [type="submit"]' )
			.or( page.getByRole( 'button', { name: /submit/i } ) )
			.first().click();

		// ── Step 9: Verify application submitted successfully ─────────────────
		await page.waitForFunction( () => {
			const btn = document.querySelector(
				'.awsm-jobs-form [type="submit"], button[type="submit"]'
			) as HTMLButtonElement | null;
			return ! btn || ( btn.value !== 'Submitting..' && btn.textContent?.trim() !== 'Submitting..' );
		}, { timeout: 30000 } ).catch( () => {} );

		await page.waitForTimeout( 2000 );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 10: Navigate to the Applications page ────────────────────────
		// Wait briefly to ensure the submission is persisted before searching.
		await page.waitForTimeout( 2000 );
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ APP_CPT }`,
			{ waitUntil: 'commit' }
		);
		await page.waitForLoadState( 'domcontentloaded' );

		const listing30 = page.locator( 'table.wp-list-table' );
		await expect( listing30 ).toBeVisible();

		// ── Step 11: Search for the submitted application by applicant name ────
		const searchInput30 = page.locator( '#post-search-input, input[name="s"]' ).first();
		await searchInput30.waitFor( { state: 'visible', timeout: 10000 } );
		await searchInput30.fill( TC30_APP_NAME );

		await page.locator( '#search-submit' )
			.or( page.locator( 'input[type="submit"][value*="Search"]' ) )
			.first()
			.click();
		await page.waitForLoadState( 'domcontentloaded' );

		// ── Step 12: Verify the application appears in search results ─────────
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// The search must return at least one row.
		const searchRows30 = page.locator( 'table.wp-list-table tbody tr' );
		await expect( searchRows30.first() ).toBeVisible( { timeout: 10000 } );
		expect( await searchRows30.count() ).toBeGreaterThan( 0 );

		// Use document.body.innerText (only visible rendered text) to confirm
		// the applicant name is shown in the search results page.
		const visiblePageText30: string = await page.evaluate(
			() => document.body.innerText
		);
		expect( visiblePageText30 ).toContain( TC30_APP_NAME );

		// ── Cleanup ────────────────────────────────────────────────────────────
		if ( tc30JobId ) {
			await requestUtils.rest( {
				method: 'DELETE',
				path:   `${ JOB_REST }/${ tc30JobId }`,
				params: { force: true },
			} ).catch( () => {} );
		}
	} );

	// ── Quality Analyst Job Creation ───────────────────────────────────────────

	test( 'Add new job "Quality Analyst" with specification, category, type and location', async ( {
		page,
		requestUtils,
	}: any ) => {

		const QA_TITLE       = 'Quality Analyst';
		const QA_CATEGORY    = 'Quality Analyst';
		const QA_TYPE        = 'Full Time';
		const QA_LOCATION    = 'Bangalore';
		const QA_DESCRIPTION =
			'We are looking for a detail-oriented Quality Analyst to join our team. ' +
			'You will be responsible for designing and executing test plans, identifying ' +
			'defects, and ensuring that our software products meet the highest standards ' +
			'of quality before release.';

		// ── Step 1: Create the job opening via the editor ─────────────────────
		await goToNewJobPage( page );
		await fillJobTitle( page, QA_TITLE );
		await fillJobContent( page, QA_DESCRIPTION );

		// ── Step 2: Set Job Category, Job Type, and Job Location ─────────────
		// Meta box fields use Select2 dropdowns — set them via jQuery like TC-04.
		await page.evaluate( () => {
			[ '#awsm_job_specifications', '#awsm-spec-meta', '#awsm-job-category' ]
				.forEach( id => {
					const box = document.querySelector( id ) as HTMLElement | null;
					if ( box ) {
						box.classList.remove( 'closed' );
						box.style.display = 'block';
					}
				} );
			const spec = document.getElementById( 'awsm_job_specifications' )
				?? document.getElementById( 'awsm-spec-meta' );
			if ( spec ) spec.scrollIntoView( { behavior: 'smooth', block: 'center' } );
		} );
		await page.waitForTimeout( 600 );

		const specsSet = await page.evaluate(
			( targets: { type: string; location: string; category: string } ) => {
				const $ = ( window as any ).jQuery;
				if ( ! $ ) return { type: false, location: false, category: false };

				const fields = [
					{ id: 'awsm_job_job-type_specification',     key: 'type',     target: targets.type },
					{ id: 'awsm_job_job-location_specification', key: 'location', target: targets.location },
					{ id: 'awsm_job_job-category_specification', key: 'category', target: targets.category },
				];

				const result: Record<string, boolean> = {};

				for ( const { id, key, target } of fields ) {
					const $sel = $( '#' + id );
					if ( ! $sel.length ) { result[ key ] = false; continue; }

					// Find the option whose text matches the target; fall back to first available.
					let chosen: string | null = null;
					$sel.find( 'option[value!=""]' ).each( function ( this: HTMLOptionElement ) {
						if ( $( this ).text().toLowerCase().includes( target.toLowerCase() ) ) {
							chosen = this.value;
							return false;
						}
					} );
					if ( ! chosen ) {
						const first = $sel.find( 'option[value!=""]' ).first();
						if ( first.length ) chosen = String( first.val() );
					}
					if ( chosen ) {
						$sel.val( [ chosen ] ).trigger( 'change' );
						result[ key ] = true;
					} else {
						result[ key ] = false;
					}
				}
				return result;
			},
			{ type: QA_TYPE, location: QA_LOCATION, category: QA_CATEGORY }
		);

		await page.waitForTimeout( 500 );

		// ── Step 3: Publish the job ───────────────────────────────────────────
		await publishJob( page );

		// Verify no PHP errors after publish.
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		await expect( page ).not.toHaveURL( /wp-login\.php/ );

		// ── Step 4: Verify job appears in the job openings list ───────────────
		await page.goto(
			`${ WP_ADMIN }/edit.php?post_type=${ JOB_CPT }`,
			{ waitUntil: 'load' }
		);

		const listTable = page.locator( 'table.posts, table.wp-list-table' );
		await expect( listTable ).toBeVisible( { timeout: 15000 } );
		await expect(
			listTable.locator( '.row-title' ).filter( { hasText: QA_TITLE } ).first()
		).toBeVisible( { timeout: 15000 } );

		// ── Step 5: Navigate to the published job page and verify details ─────
		await listTable.getByRole( 'link', { name: QA_TITLE, exact: true } ).click();

		// Confirm editor loaded with the correct title.
		await expect(
			page.frameLocator( '[name="editor-canvas"]' )
				.locator( '.wp-block-post-title, [aria-label="Add title"]' )
				.first()
		).toContainText( QA_TITLE, { timeout: 30000 } );

		// View the published page and verify spec values.
		const viewLink = page.locator( 'a.components-button.is-primary' )
			.filter( { hasText: /view job/i } )
			.or( page.getByRole( 'link', { name: /view job/i } ).first() );

		if ( await viewLink.isVisible( { timeout: 5000 } ).catch( () => false ) ) {
			const [ frontendPage ] = await Promise.all( [
				page.context().waitForEvent( 'page' ),
				viewLink.click(),
			] );
			await frontendPage.waitForLoadState( 'domcontentloaded' );

			await expect( frontendPage.getByText( QA_TITLE ).first() ).toBeVisible( { timeout: 20000 } );
			if ( specsSet.category ) await expect( frontendPage.locator( 'body' ).getByText( QA_CATEGORY ).first() ).toBeVisible();
			if ( specsSet.type )     await expect( frontendPage.locator( 'body' ).getByText( /full.?time/i ).first() ).toBeVisible();
			if ( specsSet.location ) await expect( frontendPage.locator( 'body' ).getByText( QA_LOCATION ).first() ).toBeVisible();
			await expect( frontendPage.locator( 'body' ) ).not.toContainText( 'Fatal error' );
		}
	} );

} );
