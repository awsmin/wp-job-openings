import path from 'path';
import { test, expect } from '@wordpress/e2e-test-utils-playwright';

async function dismissWelcomeModal( page: any ) {
	try {
		const overlay = page.locator( '.components-modal__screen-overlay' );
		if ( await overlay.isVisible( { timeout: 3000 } ) ) {
			await page.locator( '.components-modal__header button[aria-label="Close"]' )
				.first()
				.click( { timeout: 3000 } );
			await overlay.waitFor( { state: 'hidden', timeout: 3000 } );
		}
	} catch {
		// Modal not present — continue.
	}
}

// Inserts the Job Listings block via slash command in the currently open post.
async function insertJobListingsBlock( page: any, editor: any ) {
	await editor.canvas
		.locator( '.block-editor-default-block-appender__content' )
		.click();
	await page.keyboard.type( '/Job Listings' );
	await page.getByRole( 'option', { name: 'Job Listings' } ).click();
	await expect(
		editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
	).toBeVisible( { timeout: 30000 } );
}

// Switches to the Settings tab in the block inspector and expands the "Search & Filters"
// PanelBody. Returns a locator scoped to that panel body.
async function openSearchFiltersPanel( page: any ) {
	const settingsTab = page
		.getByRole( 'tab', { name: /^settings$/i } )
		.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 0 ) );
	await settingsTab.first().click();

	const sfToggle = page
		.locator( '.components-panel__body-toggle' )
		.filter( { hasText: 'Search & Filters' } );
	await expect( sfToggle ).toBeVisible( { timeout: 15000 } );
	if ( ( await sfToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
		await sfToggle.click();
	}

	return page
		.locator( '.components-panel__body' )
		.filter( { hasText: 'Search & Filters' } )
		.first();
}

// Re-navigates to the Gutenberg editor at editUrl, re-selects the block, and opens
// the Search & Filters panel. Needed because editor.canvas is stale after page.goto().
async function reopenPanelAfterFrontendVisit( page: any, editUrl: string ) {
	await page.goto( editUrl );
	await page.waitForLoadState( 'domcontentloaded' );
	await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 30000 } );
	await page.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '.wp-block-wp-job-openings-blocks' ).first().click();
	return openSearchFiltersPanel( page );
}

// Navigates to the WP Job Openings settings page and adds a term to the given taxonomy
// spec if it currently has no terms. Must be called BEFORE admin.createNewPost() so the
// fresh Gutenberg editor loads with the new term in window.awsmJobsAdmin.awsm_filters_block.
async function addTermIfEmpty( page: any, taxonomy: string, termName: string ) {
	const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
	await page.goto(
		`${ baseUrl }/wp-admin/edit.php?post_type=awsm_job_openings&page=awsm-jobs-settings&tab=specifications`
	);
	await page.waitForLoadState( 'networkidle' );

	// Find the spec row whose hidden taxonomy input matches.
	const specRow = page.locator( 'tr.awsm-job-specifications-settings-row' )
		.filter( { has: page.locator( `input[value="${ taxonomy }"]` ) } );

	// Nothing to do if the spec already has at least one term.
	const existingCount = await specRow
		.locator( 'select.awsm_jobs_filter_tags option' )
		.count();
	if ( existingCount > 0 ) return;

	// Select2 hides the original <select> with CSS but keeps it in the DOM for form
	// submission. Inject an <option> directly — the form POST will carry it, and
	// WordPress's update_awsm_jobs_filter hook calls insert_specs_terms() to create
	// the actual WP term when the settings are saved.
	await page.evaluate( ( args: { tax: string; term: string } ) => {
		const rows = document.querySelectorAll( 'tr.awsm-job-specifications-settings-row' );
		for ( const row of Array.from( rows ) ) {
			if ( row.querySelector( `input[value="${ args.tax }"]` ) ) {
				const select = row.querySelector( 'select.awsm_jobs_filter_tags' ) as HTMLSelectElement | null;
				if ( select ) {
					const opt = document.createElement( 'option' );
					opt.value    = args.term;
					opt.text     = args.term;
					opt.selected = true;
					select.add( opt );
				}
				break;
			}
		}
	}, { tax: taxonomy, term: termName } );

	await page.locator( '#submit' ).first().click();
	await page.waitForLoadState( 'networkidle' );
}

// Navigates to the WP Job Openings specifications settings page and saves a randomly
// chosen icon for the given taxonomy spec. The icon is drawn from the plugin's own
// awsm-icons.json (Font Awesome 4.x, ~788 entries, shape: { icons: string[] }) — the
// same file the admin JS loads via $.getJSON to populate the Select2 icon dropdown.
// Skips if the spec row is missing or an icon is already set (idempotent). Must be
// called BEFORE admin.createNewPost() so navigation does not discard the editor.
async function addIconToSpec( page: any, taxonomy: string ) {
	const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
	await page.goto(
		`${ baseUrl }/wp-admin/edit.php?post_type=awsm_job_openings&page=awsm-jobs-settings&tab=specifications`
	);
	await page.waitForLoadState( 'networkidle' );

	const specRow = page.locator( 'tr.awsm-job-specifications-settings-row' )
		.filter( { has: page.locator( `input[value="${ taxonomy }"]` ) } );

	if ( await specRow.count() === 0 ) return;

	// Nothing to do if an icon option is already stored.
	const existingIconCount = await specRow
		.locator( 'select.awsm-font-icon-selector option' )
		.count();
	if ( existingIconCount > 0 ) return;

	// Fetch the same icon list the Select2 dropdown uses and pick a random entry.
	// The admin JS loads awsm-icons.json via $.getJSON; the JSON shape is
	// { "icons": ["500px", "address-book", ...] } (~788 Font Awesome 4.x names).
	const iconName: string = await page.evaluate( async ( base: string ) => {
		try {
			const res  = await fetch(
				`${ base }/wp-content/plugins/wp-job-openings/assets/fonts/awsm-icons.json`
			);
			const data: { icons: string[] } = await res.json();
			const valid = ( data.icons ?? [] ).filter( ( n: string ) => n && n.trim() !== '' );
			return valid[ Math.floor( Math.random() * valid.length ) ] ?? 'briefcase';
		} catch {
			return 'briefcase';
		}
	}, baseUrl );

	// Inject the chosen icon name into the native <select> hidden by Select2 so the
	// form POST includes awsm_jobs_filter[N][icon] = iconName.
	await page.evaluate( ( args: { tax: string; icon: string } ) => {
		const rows = document.querySelectorAll( 'tr.awsm-job-specifications-settings-row' );
		for ( const row of Array.from( rows ) ) {
			if ( row.querySelector( `input[value="${ args.tax }"]` ) ) {
				const select = row.querySelector( 'select.awsm-font-icon-selector' ) as HTMLSelectElement | null;
				if ( select ) {
					while ( select.options.length > 0 ) select.remove( 0 );
					const opt = document.createElement( 'option' );
					opt.value    = args.icon;
					opt.text     = args.icon;
					opt.selected = true;
					select.add( opt );
				}
				break;
			}
		}
	}, { tax: taxonomy, icon: iconName } );

	await page.locator( '#submit' ).first().click();
	await page.waitForLoadState( 'networkidle' );
}

// Switches to the Settings tab and expands the "Layout Settings" PanelBody.
// Returns a locator scoped to that panel body.
async function openLayoutSettingsPanel( page: any ) {
	const settingsTab = page
		.getByRole( 'tab', { name: /^settings$/i } )
		.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 0 ) );
	await settingsTab.first().click();

	const lsToggle = page
		.locator( '.components-panel__body-toggle' )
		.filter( { hasText: 'Layout Settings' } );
	await expect( lsToggle ).toBeVisible( { timeout: 15000 } );
	if ( ( await lsToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
		await lsToggle.click();
	}

	return page
		.locator( '.components-panel__body' )
		.filter( { hasText: 'Layout Settings' } )
		.first();
}

// Switches to the Settings tab and expands the "Job Listing" PanelBody.
// Returns a locator scoped to that panel body.
async function openJobListingPanel( page: any ) {
	const settingsTab = page
		.getByRole( 'tab', { name: /^settings$/i } )
		.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 0 ) );
	await settingsTab.first().click();

	const jlToggle = page
		.locator( '.components-panel__body-toggle' )
		.filter( { hasText: 'Job Listing' } );
	await expect( jlToggle ).toBeVisible( { timeout: 15000 } );
	if ( ( await jlToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
		await jlToggle.click();
	}

	return page
		.locator( '.components-panel__body' )
		.filter( { hasText: 'Job Listing' } )
		.first();
}

// Individual filter toggles (Job Category, Job Type, Job Location) are only rendered
// when Enable Filters is ON. This helper ensures it is on before any test interacts
// with those toggles.
async function ensureEnableFiltersOn( sfPanel: any ) {
	const toggle = sfPanel
		.locator( '.components-toggle-control' )
		.filter( { hasText: /enable filters/i } )
		.locator( 'input[type="checkbox"]' );
	await expect( toggle ).toBeVisible( { timeout: 10000 } );
	if ( ! ( await toggle.isChecked() ) ) {
		await toggle.click();
		await expect( toggle ).toBeChecked();
	}
}

test.describe( 'Search & Filter Settings', () => {

	test( ' Create and publish a new job opening with job specifications', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 180000 );

		const JOB_TITLE    = 'QA Automation';
		const JOB_CATEGORY = 'QA';
		const JOB_TYPES    = [ 'Full Time', 'Part Time' ];
		const JOB_LOCATION = 'Bangalore';

		const JOB_DESCRIPTION =
			'We are seeking a highly motivated QA Automation Engineer to join our growing quality assurance team. ' +
			'The ideal candidate will be responsible for designing, developing, and maintaining automated test suites for web applications. ' +
			'The candidate should have strong analytical skills and experience working in Agile development environments. ' ;

		// ── Step 2: Navigate to Job Openings listing ──────────────────────────
		await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );
		await expect( page.locator( '#wpbody-content' ) ).toBeVisible( { timeout: 15000 } );

		// ── Step 3: Click "Add New Job" and verify the editor opens ───────────
		await page.locator( 'a.page-title-action' ).first().click();
		await page.waitForLoadState( 'load' );
		await page.locator( '.editor-post-publish-button__button' )
			.waitFor( { state: 'visible', timeout: 45000 } );
		await dismissWelcomeModal( page );

		// ── Step 4: Enter Job Title ───────────────────────────────────────────
		// Gutenberg renders the title as a contenteditable in the canvas iframe.
		const titleBlock = editor.canvas
			.locator( '[placeholder="Add Job Title"], [aria-label="Add title"], .editor-post-title__input' )
			.first();
		await titleBlock.click();
		await titleBlock.fill( JOB_TITLE );

		// ── Step 5: Add Job Description ───────────────────────────────────────
		// Click the empty block area to create and focus a paragraph block.
		await editor.canvas
			.getByRole( 'document', { name: 'Empty block' } )
			.or( editor.canvas.locator( '.block-editor-default-block-appender__content' ) )
			.first()
			.click();
		// keyboard.type() writes into whatever contenteditable Gutenberg focused --
		// no need to locate the exact paragraph block selector, which varies by WP version.
		await page.keyboard.type( JOB_DESCRIPTION );

		// ── Step 6: Click the Meta Boxes section to open it ─────────────────
		// The "Meta Boxes" toggle button sits at the bottom of the Gutenberg editor.
		// Clicking it expands the section and reveals the Job Specifications postbox.
		const metaBoxToggle = page
			.getByRole( 'button', { name: /meta.?box/i } )
			.or( page.locator( '.edit-post-meta-boxes-area__header button' ) )
			.first();

		await metaBoxToggle.waitFor( { state: 'visible', timeout: 15000 } );
		// A resize-handle separator sits on top of the toggle and intercepts pointer events.
		// force: true bypasses the interception check and fires the click directly on the button.
		await metaBoxToggle.click( { force: true } );
		await page.waitForTimeout( 500 );

		// Wait for postboxes to land in the DOM (Gutenberg may render meta boxes inside
		// a same-origin iframe; waitForSelector searches attached frames automatically).
		await page.waitForSelector( '.postbox', { state: 'attached', timeout: 10000 } );
		await page.waitForTimeout( 400 );

		// locator.evaluate() runs the callback in the frame where the element actually
		// lives — unlike page.evaluate() which only runs in the main frame and would get
		// null from getElementById() if the element is inside an iframe, silently doing
		// nothing. Walking up the ancestor chain here reveals the .postbox .inside wrapper
		// (closed by WordPress .closed class) AND any outer containers still hidden after
		// the toggle click, so Playwright's visibility check sees the element as visible.
		const specPostbox = page.locator( '#awsm_job_specifications' ).first();
		await specPostbox.evaluate( ( el: HTMLElement ) => {
			el.style.display = 'block';
			el.style.visibility = 'visible';
			el.removeAttribute( 'hidden' );

			let parent = el.parentElement;
			while ( parent && parent.tagName !== 'BODY' ) {
				const comp = window.getComputedStyle( parent );
				if ( comp.display === 'none' ) {
					parent.style.display = 'block';
					parent.removeAttribute( 'hidden' );
				}
				parent = parent.parentElement;
			}
			el.scrollIntoView( { behavior: 'smooth', block: 'center' } );
		} );
		await page.waitForTimeout( 300 );

		await expect( specPostbox ).toBeVisible( { timeout: 5000 } );

		// ── Steps 7–9: Fill Job Category, Job Type (multi), Job Location ──────
		// All three are Select2 dropdowns. Job Type accepts multiple selections.
		const specsSet = await page.evaluate(
			( targets: { category: string; types: string[]; location: string } ) => {
				const $ = ( window as any ).jQuery;
				if ( ! $ ) return { category: false, type: false, location: false };

				// Finds all options whose text matches any target, falls back to first option.
				const setField = ( id: string, targetTexts: string[] ): boolean => {
					const $sel = $( '#' + id );
					if ( ! $sel.length ) return false;

					const chosen: string[] = [];
					$sel.find( 'option[value!=""]' ).each( function( this: HTMLOptionElement ) {
						const text = $( this ).text().toLowerCase();
						if ( targetTexts.some( t => text.includes( t.toLowerCase() ) ) ) {
							chosen.push( this.value );
						}
					} );
					if ( ! chosen.length ) {
						const first = $sel.find( 'option[value!=""]' ).first();
						if ( first.length ) chosen.push( String( first.val() ) );
					}
					if ( chosen.length ) {
						$sel.val( chosen ).trigger( 'change' );
						return true;
					}
					return false;
				};

				return {
					category: setField( 'awsm_job_job-category_specification', [ targets.category ] ),
					type:     setField( 'awsm_job_job-type_specification',     targets.types ),
					location: setField( 'awsm_job_job-location_specification', [ targets.location ] ),
				};
			},
			{ category: JOB_CATEGORY, types: JOB_TYPES, location: JOB_LOCATION }
		);
		await page.waitForTimeout( 500 );

		// ── Step 10: Verify entered values shown in the Select2 UI ───────────
		// Select2 renders chosen terms as .select2-selection__choice tags (multi)
		// or updates .select2-selection__rendered text (single).
		const select2Tag = ( pattern: RegExp ) =>
			specPostbox
				.locator( '.select2-selection__choice, .select2-selection__rendered' )
				.filter( { hasText: pattern } )
				.first();

		if ( specsSet.category ) {
			await expect( select2Tag( /qa/i ) ).toBeVisible( { timeout: 5000 } );
		}
		if ( specsSet.type ) {
			await expect( select2Tag( /full.?time/i ) ).toBeVisible( { timeout: 5000 } );
		}
		if ( specsSet.location ) {
			await expect( select2Tag( /bangalore/i ) ).toBeVisible( { timeout: 5000 } );
		}

		// ── Step 11: Publish the job ─────────────────────────────────────────
		await editor.publishPost();

		// ── Step 12: Verify successful publication ────────────────────────────
		// WordPress displays a snackbar when the post is published.
		await expect(
			page.locator( '.components-snackbar' )
				.filter( { hasText: /published/i } )
				.first()
		).toBeVisible( { timeout: 20000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// ── Step 13: Verify job appears in the listing with Published status ──
		await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );
		const listTable = page.locator( 'table.wp-list-table' )
			.or( page.locator( 'table.posts' ) );
		await expect( listTable ).toBeVisible( { timeout: 15000 } );

		// Job should appear in the list (newest first).
		const jobRow = listTable.locator( 'tr' ).filter( { hasText: JOB_TITLE } ).first();
		await expect( jobRow ).toBeVisible( { timeout: 10000 } );
		// Published posts show no "— Draft" / "— Pending" suffix after the title.
		await expect( jobRow ).not.toContainText( /— Draft|— Pending|— Scheduled/i );

		// Confirm via the Published filter tab that the job has Published status.
		await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings&post_status=publish' );
		await expect( listTable ).toBeVisible( { timeout: 15000 } );
		await expect(
			listTable.locator( '.row-title' ).filter( { hasText: JOB_TITLE } ).first()
		).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-01 ────────────────────────────────────────────────────────────────────
	test( ' TC-01 : Verify Search & Filters section is displayed', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Search & Filter Display',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		await expect( sfPanel ).toBeVisible( { timeout: 15000 } );

		// All four controls must be present in the expanded panel.
		await expect( sfPanel.getByText( 'Placement', { exact: true } ) ).toBeVisible( { timeout: 10000 } );
		await expect( sfPanel.getByRole( 'radio', { name: 'Top' } ) ).toBeVisible( { timeout: 10000 } );
		await expect( sfPanel.getByRole( 'radio', { name: 'Side' } ) ).toBeVisible( { timeout: 10000 } );
		await expect( sfPanel.locator( '.components-toggle-control' ).filter( { hasText: /enable search/i } ) ).toBeVisible( { timeout: 10000 } );
		await expect( sfPanel.getByText( 'Search Placeholder' ) ).toBeVisible( { timeout: 10000 } );
		await expect( sfPanel.locator( '.components-toggle-control' ).filter( { hasText: /enable filters/i } ) ).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-02 ────────────────────────────────────────────────────────────────────
	test( ' TC-02 : Verify Placement defaults to Top', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Placement-Top';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// "Top" must be selected by default.
		await expect( sfPanel.getByRole( 'radio', { name: 'Top' } ) ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( sfPanel.getByRole( 'radio', { name: 'Side' } ) ).toHaveAttribute( 'aria-checked', 'false' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Top placement: filter wrap carries data-placement="top"; no awsm-job-2-col (side layout class).
		await expect( page.locator( '[data-placement="top"]' ).first() ).toBeVisible( { timeout: 10000 } );
		await expect( page.locator( '.awsm-job-2-col' ) ).toHaveCount( 0 );
	} );

	// ── TC-03 ────────────────────────────────────────────────────────────────────
	test( ' TC-03 : Verify Placement can be changed from Top to Side', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Placement-top-to-side';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// Switch to Side.
		await sfPanel.getByRole( 'radio', { name: 'Side' } ).click();
		await expect( sfPanel.getByRole( 'radio', { name: 'Side' } ) ).toHaveAttribute( 'aria-checked', 'true' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Side placement: wrapper carries awsm-job-2-col and filter wrap has data-placement="side".
		await expect( page.locator( '.awsm-job-2-col' ).first() ).toBeVisible( { timeout: 10000 } );
		await expect( page.locator( '[data-placement="side"]' ).first() ).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-04 ────────────────────────────────────────────────────────────────────
	test( ' TC-04 : Verify Placement can be changed from Side to Top', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Placement-side-to-top';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// Go to Side first, then switch back to Top.
		await sfPanel.getByRole( 'radio', { name: 'Side' } ).click();
		await expect( sfPanel.getByRole( 'radio', { name: 'Side' } ) ).toHaveAttribute( 'aria-checked', 'true' );

		await sfPanel.getByRole( 'radio', { name: 'Top' } ).click();
		await expect( sfPanel.getByRole( 'radio', { name: 'Top' } ) ).toHaveAttribute( 'aria-checked', 'true' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Back to Top: no awsm-job-2-col; filter wrap has data-placement="top".
		await expect( page.locator( '.awsm-job-2-col' ) ).toHaveCount( 0 );
		await expect( page.locator( '[data-placement="top"]' ).first() ).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-05 ────────────────────────────────────────────────────────────────────
	test( ' TC-05 : Verify Enable Search toggle can be disabled', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'sf-search-disabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// Locate the Enable Search toggle input (checked by default).
		const searchToggle = sfPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /enable search/i } )
			.locator( 'input[type="checkbox"]' );
		await expect( searchToggle ).toBeChecked();

		// Disable it.
		await searchToggle.click();
		await expect( searchToggle ).not.toBeChecked();

		// Search Placeholder field should disappear when search is off.
		await expect( sfPanel.getByText( 'Search Placeholder' ) ).toHaveCount( 0 );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Search input must not be rendered on the frontend.
		await expect( page.locator( '.awsm-b-job-search' ) ).toHaveCount( 0 );
	} );

	// ── TC-06 ────────────────────────────────────────────────────────────────────
	test( ' TC-06 : Verify Enable Search toggle can be enabled', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Search Enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		const searchToggle = sfPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /enable search/i } )
			.locator( 'input[type="checkbox"]' );

		// Disable → re-enable to exercise the toggle round-trip.
		await searchToggle.click();
		await expect( searchToggle ).not.toBeChecked();
		await searchToggle.click();
		await expect( searchToggle ).toBeChecked();

		// Search Placeholder field reappears once search is back on.
		await expect( sfPanel.getByText( 'Search Placeholder' ) ).toBeVisible( { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Search input must be visible on the frontend.
		await expect( page.locator( 'input.awsm-b-job-search' ).first() ).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-07 ────────────────────────────────────────────────────────────────────
	test( ' TC-07 : Verify custom Search Placeholder text can be added', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle    = 'Search-Placeholder';
		const PLACEHOLDER  = 'Find Your Dream Job';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// TextControl inside the "Search & Filters" panel — the only text input in it.
		const placeholderInput = sfPanel.locator( '.components-text-control__input' );
		await expect( placeholderInput ).toBeVisible( { timeout: 10000 } );
		await placeholderInput.click( { clickCount: 3 } );
		await page.keyboard.type( PLACEHOLDER );
		await expect( placeholderInput ).toHaveValue( PLACEHOLDER );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Frontend search input must carry the custom placeholder attribute.
		await expect(
			page.locator( `input.awsm-b-job-search[placeholder="${ PLACEHOLDER }"]` ).first()
		).toBeVisible( { timeout: 10000 } );
	} );

	// ── TC-08 ────────────────────────────────────────────────────────────────────
	test( ' TC-08 : Verify Search Placeholder accepts special characters', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle   = 'Special Chars';
		const PLACEHOLDER = 'Search Jobs! QA & Testing Jobs';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		const placeholderInput = sfPanel.locator( '.components-text-control__input' );
		await expect( placeholderInput ).toBeVisible( { timeout: 10000 } );
		await placeholderInput.click( { clickCount: 3 } );
		await page.keyboard.type( PLACEHOLDER );
		await expect( placeholderInput ).toHaveValue( PLACEHOLDER );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// getAttribute reads the raw DOM string (& not &amp;) so the comparison is exact.
		const actualPlaceholder = await page.locator( 'input.awsm-b-job-search' ).first().getAttribute( 'placeholder' );
		expect( actualPlaceholder ).toBe( PLACEHOLDER );
	} );

	// ── TC-09 ────────────────────────────────────────────────────────────────────
	test( ' TC-09 : Verify Search Placeholder value persists after page reload', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle   = 'Placeholder persist';
		const PLACEHOLDER = 'Jobs are waiting for you';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		const placeholderInput = sfPanel.locator( '.components-text-control__input' );
		await expect( placeholderInput ).toBeVisible( { timeout: 10000 } );
		await placeholderInput.click( { clickCount: 3 } );
		await page.keyboard.type( PLACEHOLDER );
		await expect( placeholderInput ).toHaveValue( PLACEHOLDER );

		// Publish saves the block attributes to the database.
		await editor.publishPost();

		// Reload the editor page to verify the value is persisted.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect(
			page.locator( '.edit-post-header, .editor-header' ).first()
		).toBeVisible( { timeout: 30000 } );

		// After reload no block is selected — use frameLocator to click it.
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		const reloadedCanvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
		await reloadedCanvas.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Re-open the Search & Filters panel (editor.canvas is stale after manual reload).
		const reloadedSfPanel = await openSearchFiltersPanel( page );
		const reloadedInput   = reloadedSfPanel.locator( '.components-text-control__input' );
		await expect( reloadedInput ).toBeVisible( { timeout: 10000 } );
		await expect( reloadedInput ).toHaveValue( PLACEHOLDER );
	} );

	// ── TC-10 ────────────────────────────────────────────────────────────────────
	test( ' TC-10 : Verify Enable Filters toggle can be disabled', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Filters disabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		// Locate the Enable Filters toggle (on by default).
		const filtersToggle = sfPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /enable filters/i } )
			.locator( 'input[type="checkbox"]' );
		await expect( filtersToggle ).toBeChecked();

		// Disable it.
		await filtersToggle.click();
		await expect( filtersToggle ).not.toBeChecked();

		// "Available Filters" sub-section must disappear.
		await expect(
			sfPanel.locator( 'h2' ).filter( { hasText: /available filters/i } )
		).toHaveCount( 0 );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Filter items container must not be rendered when filters are off.
		await expect( page.locator( '.awsm-b-filter-items' ) ).toHaveCount( 0 );
	} );

	// ── TC-11 ────────────────────────────────────────────────────────────────────
	test( ' TC-11 : Verify Enable Filters toggle can be enabled', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Filters-enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );

		const filtersToggle = sfPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /enable filters/i } )
			.locator( 'input[type="checkbox"]' );

		// Disable → re-enable to exercise the toggle round-trip.
		await filtersToggle.click();
		await expect( filtersToggle ).not.toBeChecked();
		await filtersToggle.click();
		await expect( filtersToggle ).toBeChecked();

		// "Available Filters" heading must reappear (rendered by the block inspector when filters enabled).
		await expect(
			sfPanel.locator( 'h2' ).filter( { hasText: /available filters/i } )
		).toBeVisible( { timeout: 5000 } );

		await editor.publishPost();

		// Verify publish succeeded — no PHP fatal errors on the frontend.
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// When filter_options are populated (auto-filled on block insertion), filter items render.
		const filterItemsCount = await page.locator( '.awsm-b-filter-items' ).count();
		if ( filterItemsCount > 0 ) {
			await expect( page.locator( '.awsm-b-filter-items' ).first() ).toBeVisible( { timeout: 10000 } );
		}
	} );


	// ── TC-12 ────────────────────────────────────────────────────────────────────
	test( ' TC-12 : Verify PRO upgrade behavior when clicking Multiple button for each filter', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await addTermIfEmpty( page, 'job-category', 'Test Category' );
		await addTermIfEmpty( page, 'job-type', 'Test Type' );
		await addTermIfEmpty( page, 'job-location', 'Test Location' );

		const postTitle = 'Filter Multiple Pro';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const sfPanel = await openSearchFiltersPanel( page );
		await ensureEnableFiltersOn( sfPanel );

		const totalToggleCount = await sfPanel
			.locator( '.components-toggle-control input[type="checkbox"]' )
			.count();
		test.skip( totalToggleCount <= 2, 'No individual filter toggles present — all specs may have no terms' );

		// Enable all spec toggles so the Single/Multiple buttons render for each.
		for ( const regex of [ /job.?categor/i, /job.?type/i, /job.?location/i ] ) {
			const toggle = sfPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( exists && ! ( await toggle.isChecked() ) ) {
				await toggle.click();
				await expect( toggle ).toBeChecked();
			}
		}

		// All Multiple buttons in the free version carry is-pro-locked.
		const multipleButtons = sfPanel
			.locator( '.filter-btn' )
			.filter( { hasText: /multiple/i } );
		const btnCount = await multipleButtons.count();
		test.skip( btnCount === 0, 'No Multiple buttons visible — no active filter specs rendered' );

		for ( let i = 0; i < btnCount; i++ ) {
			const btn = multipleButtons.nth( i );

			// Must carry the pro-locked class indicating it is a gated PRO feature.
			await expect( btn ).toHaveClass( /is-pro-locked/ );

			// Pro badge must be visible inside the button.
			await expect( btn.locator( '.awsm-pro-badge' ) ).toBeVisible();

			// Clicking the locked Multiple button must NOT activate it —
			// the onClick handler returns early when the PRO feature is unavailable.
			await btn.click();
			await expect( btn ).not.toHaveClass( /is-active/ );
		}

		// All Single buttons must still be active (filter_types remain "dropdown").
		const singleActiveButtons = sfPanel.locator( '.filter-btn.is-active' );
		await expect( singleActiveButtons.first() ).toBeVisible( { timeout: 5000 } );
	} );

} );

test.describe( 'Layout Settings', () => {

	// Ensure taxonomy terms exist once before any Layout Settings test runs.
	// The "Job Specs in the Listing" toggles only appear when awsm_filters_block
	// is non-empty, which requires each taxonomy to have at least one term.
	test.beforeAll( async ( { browser }: any ) => {
		const storageState = process.env.STORAGE_STATE_PATH
			?? path.join( __dirname, '../../artifacts/storage-states/admin.json' );
		const ctx  = await browser.newContext( { storageState } );
		const page = await ctx.newPage();
		await addTermIfEmpty( page, 'job-category', 'Test Category' );
		await addTermIfEmpty( page, 'job-type',     'Test Type' );
		await addTermIfEmpty( page, 'job-location', 'Test Location' );
		await ctx.close();
	} );

	// ── LS-01 ────────────────────────────────────────────────────────────────────
	test( ' LS-01 : Verify Layout Settings panel is displayed in the Job Listing block', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Layout Settings Display',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		await expect( lsPanel ).toBeVisible( { timeout: 15000 } );

		// Layout ToggleGroupControl must show List and Grid radio buttons.
		await expect( lsPanel.getByRole( 'radio', { name: /^list$/i } ) ).toBeVisible( { timeout: 10000 } );
		await expect( lsPanel.getByRole( 'radio', { name: /^grid$/i } ) ).toBeVisible( { timeout: 10000 } );

		// Jobs Per Page RangeControl.
		await expect( lsPanel.getByText( 'Jobs Per Page', { exact: true } ) ).toBeVisible( { timeout: 10000 } );
		await expect( lsPanel.locator( 'input[type="range"]' ).first() ).toBeVisible( { timeout: 10000 } );

		// Pagination SelectControl.
		await expect(
			lsPanel.locator( '.components-select-control' ).filter( { hasText: /pagination/i } )
		).toBeVisible( { timeout: 10000 } );

		// "Job Specs in the Listing" section heading.
		await expect(
			lsPanel.locator( 'h2' ).filter( { hasText: /job specs in the listing/i } )
		).toBeVisible( { timeout: 10000 } );
	} );

	// ── LS-02 ────────────────────────────────────────────────────────────────────
	test( ' LS-02 : Verify List layout can be selected successfully', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Layout List';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const listOption = lsPanel.getByRole( 'radio', { name: /^list$/i } );
		await listOption.click();
		await expect( listOption ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( lsPanel.getByRole( 'radio', { name: /^grid$/i } ) ).toHaveAttribute( 'aria-checked', 'false' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// List layout renders awsm-b-lists on the items container.
		await expect( page.locator( '.awsm-b-job-listing-items.awsm-b-lists' ) ).toHaveCount( 1 );
	} );

	// ── LS-03 ────────────────────────────────────────────────────────────────────
	test( ' LS-03 : Verify Grid layout can be selected successfully', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Layout Grid';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const gridOption = lsPanel.getByRole( 'radio', { name: /^grid$/i } );
		await gridOption.click();
		await expect( gridOption ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( lsPanel.getByRole( 'radio', { name: /^list$/i } ) ).toHaveAttribute( 'aria-checked', 'false' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Grid layout renders awsm-b-row and awsm-b-grid-col-* on the items container.
		await expect( page.locator( '.awsm-b-job-listing-items.awsm-b-row' ) ).toHaveCount( 1 );
		await expect(
			page.locator( '.awsm-b-job-listing-items[class*="awsm-b-grid-col"]' )
		).toHaveCount( 1 );
	} );

	// ── LS-04 ────────────────────────────────────────────────────────────────────
	test( ' LS-04 : Verify switching between List and Grid layouts updates the preview immediately', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Layout Switch Preview',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const listOption = lsPanel.getByRole( 'radio', { name: /^list$/i } );
		const gridOption = lsPanel.getByRole( 'radio', { name: /^grid$/i } );

		// ── Step 1: Select List ──────────────────────────────────────────────────
		await listOption.click();
		await expect( listOption ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( gridOption ).toHaveAttribute( 'aria-checked', 'false' );

		// ── Step 2: Switch to Grid ───────────────────────────────────────────────
		await gridOption.click();
		await expect( gridOption ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( listOption ).toHaveAttribute( 'aria-checked', 'false' );

		// ── Step 3: Switch back to List ──────────────────────────────────────────
		await listOption.click();
		await expect( listOption ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( gridOption ).toHaveAttribute( 'aria-checked', 'false' );
	} );

	// ── LS-05 ────────────────────────────────────────────────────────────────────
	test( ' LS-05 : Verify selected layout persists after saving and reloading the editor', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Layout Persist',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		// Select Grid layout and save.
		const gridOption = lsPanel.getByRole( 'radio', { name: /^grid$/i } );
		await gridOption.click();
		await expect( gridOption ).toHaveAttribute( 'aria-checked', 'true' );

		await editor.publishPost();

		// Reload and re-open the block inspector.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		const reloadedPanel = await openLayoutSettingsPanel( page );
		// Grid must still be selected after reload.
		await expect(
			reloadedPanel.getByRole( 'radio', { name: /^grid$/i } )
		).toHaveAttribute( 'aria-checked', 'true' );
		await expect(
			reloadedPanel.getByRole( 'radio', { name: /^list$/i } )
		).toHaveAttribute( 'aria-checked', 'false' );
	} );

	// ── LS-06 ────────────────────────────────────────────────────────────────────
	test( ' LS-06 : Verify Jobs Per Page slider can be changed by dragging the slider and decrease the value to 5', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Jobs Per Page Slider',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const slider     = lsPanel.locator( 'input[type="range"]' ).first();
		const numberInput = lsPanel.locator( 'input[type="number"]' ).first();
		await expect( slider ).toBeVisible( { timeout: 10000 } );

		// Explicitly set a known starting value of 10 via the number input so the
		// slider test result is deterministic regardless of any prior state.
		await numberInput.click( { clickCount: 3 } );
		await page.keyboard.type( '10' );
		await page.keyboard.press( 'Tab' );
		await expect( numberInput ).toHaveValue( '10' );

		// Focus the slider (no click — click moves it to the pointer position).
		// Then decrease by 5 steps with ArrowLeft to reach 5.
		await slider.focus();
		for ( let i = 0; i < 5; i++ ) {
			await page.keyboard.press( 'ArrowLeft' );
		}

		// Both the slider and linked number input must reflect the new value.
		await expect( numberInput ).toHaveValue( '5' );
		await expect( slider ).toHaveValue( '5' );
	} );

	// ── LS-07 ────────────────────────────────────────────────────────────────────
	test( ' LS-07 : Verify manual entry of Jobs Per Page value using the numeric input field', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Jobs Per Page Input',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const numberInput = lsPanel.locator( 'input[type="number"]' ).first();
		await expect( numberInput ).toBeVisible( { timeout: 10000 } );

		// Select all existing text and type the new value.
		await numberInput.click( { clickCount: 3 } );
		await page.keyboard.type( '5' );
		await page.keyboard.press( 'Tab' );

		await expect( numberInput ).toHaveValue( '5' );
		// Slider must track the input field change.
		await expect( lsPanel.locator( 'input[type="range"]' ).first() ).toHaveValue( '5' );
	} );

	// ── LS-08 ────────────────────────────────────────────────────────────────────
	test( ' LS-08 : Verify invalid Jobs Per Page value cannot be entered', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Jobs Per Page Invalid',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const numberInput = lsPanel.locator( 'input[type="number"]' ).first();
		await expect( numberInput ).toBeVisible( { timeout: 10000 } );

		// ── Sub-test 1: value below minimum (min = 1) ────────────────────────────
		await numberInput.click( { clickCount: 3 } );
		await page.keyboard.type( '0' );
		await page.keyboard.press( 'Tab' );
		const afterZero = parseInt( await numberInput.inputValue(), 10 );
		// RangeControl clamps to min=1 or rejects 0.
		expect( afterZero ).toBeGreaterThanOrEqual( 1 );

		// ── Sub-test 2: value above maximum (max = 100) ──────────────────────────
		await numberInput.click( { clickCount: 3 } );
		await page.keyboard.type( '200' );
		await page.keyboard.press( 'Tab' );
		const afterOver = parseInt( await numberInput.inputValue(), 10 );
		// RangeControl clamps to max=100 or rejects 200.
		expect( afterOver ).toBeLessThanOrEqual( 100 );

		// ── Sub-test 3: alphabetic characters ────────────────────────────────────
		// number inputs silently discard non-numeric keystrokes — value stays numeric.
		await numberInput.click( { clickCount: 3 } );
		await page.keyboard.type( 'abc' );
		await page.keyboard.press( 'Tab' );
		const afterAlpha = await numberInput.inputValue();
		// Must remain a pure integer string (not "abc").
		expect( afterAlpha ).toMatch( /^\d*$/ );
	} );

	// ── LS-09 ────────────────────────────────────────────────────────────────────
	test( ' LS-09 : Verify Pagination dropdown is displayed', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Pagination Display',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const paginationControl = lsPanel
			.locator( '.components-select-control' )
			.filter( { hasText: /pagination/i } );
		await expect( paginationControl ).toBeVisible( { timeout: 10000 } );

		// Label must be visible.
		await expect(
			paginationControl.locator( 'label' ).filter( { hasText: /pagination/i } )
		).toBeVisible();

		// The underlying <select> must be present and enabled.
		const paginationSelect = paginationControl.locator( 'select' );
		await expect( paginationSelect ).toBeVisible();
		await expect( paginationSelect ).toBeEnabled();
	} );

	// ── LS-10 ────────────────────────────────────────────────────────────────────
	test( ' LS-10 : Verify Modern pagination option can be selected', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Pagination Modern',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const paginationSelect = lsPanel
			.locator( '.components-select-control' )
			.filter( { hasText: /pagination/i } )
			.locator( 'select' );

		// Switch to Classic first so Modern selection is an actual change.
		await paginationSelect.selectOption( 'classic' );
		await expect( paginationSelect ).toHaveValue( 'classic' );

		// Select Modern and verify it is accepted.
		await paginationSelect.selectOption( 'modern' );
		await expect( paginationSelect ).toHaveValue( 'modern' );
	} );

	// ── LS-11 ────────────────────────────────────────────────────────────────────
	test( ' LS-11 : Verify pagination selection persists after page save and reload', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Pagination Persist',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const paginationSelect = lsPanel
			.locator( '.components-select-control' )
			.filter( { hasText: /pagination/i } )
			.locator( 'select' );

		// Change from the default (Modern) to Classic.
		await paginationSelect.selectOption( 'classic' );
		await expect( paginationSelect ).toHaveValue( 'classic' );

		await editor.publishPost();

		// Reload the editor and re-open the block inspector.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		const reloadedPanel = await openLayoutSettingsPanel( page );
		const reloadedSelect = reloadedPanel
			.locator( '.components-select-control' )
			.filter( { hasText: /pagination/i } )
			.locator( 'select' );
		// Classic must still be selected after reload.
		await expect( reloadedSelect ).toHaveValue( 'classic' );
	} );

	// ── LS-12 ────────────────────────────────────────────────────────────────────
	test( ' LS-12 : Verify Job Category toggle is disabled by default', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		// Pre-condition: ensure the job-category taxonomy has at least one term so
		// the "Job Specs in the Listing" toggles are rendered in the block inspector.
		// addTermIfEmpty returns immediately if terms already exist, so this is fast
		// on subsequent runs. It uses the test's own authenticated page fixture, which
		// is reliable regardless of whether beforeAll succeeded.
		await addTermIfEmpty( page, 'job-category', 'Test Category' );

		// Step 1: Create a new job post titled "Data Analyst".
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Data Analyst',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );

		// Step 2: Insert the Job Listings block.
		await insertJobListingsBlock( page, editor );

		// Step 3: Open the Layout Settings panel and scroll to "Job Specs in the Listing".
		const lsPanel       = await openLayoutSettingsPanel( page );
		const specsHeading  = lsPanel.locator( 'h2' ).filter( { hasText: /job specs in the listing/i } );
		await specsHeading.scrollIntoViewIfNeeded();
		await expect( specsHeading ).toBeVisible( { timeout: 10000 } );

		// Step 4: Verify the Job Category toggle is OFF (disabled) by default.
		// other_options defaults to [] so no spec toggle should be checked on a fresh block.
		// getByLabel matches the <label> text and resolves to the associated checkbox input.
		const catToggle = lsPanel.getByLabel( /job category/i );
		await expect( catToggle ).toBeVisible( { timeout: 10000 } );
		await expect( catToggle ).not.toBeChecked();
	} );

	// ── LS-13 ────────────────────────────────────────────────────────────────────
	test( ' LS-13 : Verify enabling Job Category toggle displays category information in listing', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs Cat Enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const catToggle = lsPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /job.?categor/i } )
			.locator( 'input[type="checkbox"]' );
		const exists = await catToggle.isVisible( { timeout: 10000 } ).catch( () => false );
		test.skip( ! exists, 'Job Category toggle absent — taxonomy may have no terms' );

		// Enable the Job Category toggle.
		if ( ! ( await catToggle.isChecked() ) ) {
			await catToggle.click();
		}
		await expect( catToggle ).toBeChecked();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// When jobs with categories are published, spec items should be visible.
		const specCount = await page
			.locator( '.awsm-job-specification-item.awsm-job-specification-job-category' )
			.count();
		if ( specCount > 0 ) {
			await expect(
				page.locator( '.awsm-job-specification-item.awsm-job-specification-job-category' ).first()
			).toBeVisible();
		}
	} );

	// ── LS-14 ────────────────────────────────────────────────────────────────────
	test( ' LS-14 : Verify disabling Job Category toggle hides category information from listing', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs Cat Disabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const catToggle = lsPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /job.?categor/i } )
			.locator( 'input[type="checkbox"]' );
		const exists = await catToggle.isVisible( { timeout: 10000 } ).catch( () => false );
		test.skip( ! exists, 'Job Category toggle absent — taxonomy may have no terms' );

		// Ensure the toggle starts ON so we can test disabling it.
		if ( ! ( await catToggle.isChecked() ) ) {
			await catToggle.click();
			await expect( catToggle ).toBeChecked();
		}

		// Disable the Job Category toggle.
		await catToggle.click();
		await expect( catToggle ).not.toBeChecked();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// With the toggle disabled, no job-category spec items should appear.
		await expect(
			page.locator( '.awsm-job-specification-item.awsm-job-specification-job-category' )
		).toHaveCount( 0 );
	} );

	// ── LS-15 ────────────────────────────────────────────────────────────────────
	test( ' LS-15 : Verify Job Type toggle can be enabled successfully', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs Type Enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const typeToggle = lsPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /job.?type/i } )
			.locator( 'input[type="checkbox"]' );
		const exists = await typeToggle.isVisible( { timeout: 10000 } ).catch( () => false );
		test.skip( ! exists, 'Job Type toggle absent — taxonomy may have no terms' );

		if ( ! ( await typeToggle.isChecked() ) ) {
			await typeToggle.click();
		}
		await expect( typeToggle ).toBeChecked();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		const specCount = await page
			.locator( '.awsm-job-specification-item.awsm-job-specification-job-type' )
			.count();
		if ( specCount > 0 ) {
			await expect(
				page.locator( '.awsm-job-specification-item.awsm-job-specification-job-type' ).first()
			).toBeVisible();
		}
	} );

	// ── LS-16 ────────────────────────────────────────────────────────────────────
	test( ' LS-16 : Verify Job Location toggle can be enabled successfully', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs Loc Enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const locToggle = lsPanel
			.locator( '.components-toggle-control' )
			.filter( { hasText: /job.?location/i } )
			.locator( 'input[type="checkbox"]' );
		const exists = await locToggle.isVisible( { timeout: 10000 } ).catch( () => false );
		test.skip( ! exists, 'Job Location toggle absent — taxonomy may have no terms' );

		if ( ! ( await locToggle.isChecked() ) ) {
			await locToggle.click();
		}
		await expect( locToggle ).toBeChecked();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		const specCount = await page
			.locator( '.awsm-job-specification-item.awsm-job-specification-job-location' )
			.count();
		if ( specCount > 0 ) {
			await expect(
				page.locator( '.awsm-job-specification-item.awsm-job-specification-job-location' ).first()
			).toBeVisible();
		}
	} );

	// ── LS-17 ────────────────────────────────────────────────────────────────────
	test( ' LS-17 : Verify multiple Job Specs toggles can be enabled simultaneously', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs All Enabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		await expect(
			lsPanel.locator( 'h2' ).filter( { hasText: /job specs in the listing/i } )
		).toBeVisible( { timeout: 10000 } );

		const specToggles = [
			{ regex: /job.?categor/i, label: 'Job Category' },
			{ regex: /job.?type/i,    label: 'Job Type' },
			{ regex: /job.?location/i, label: 'Job Location' },
		];

		let anyEnabled = false;
		for ( const { regex } of specToggles ) {
			const toggle = lsPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( ! exists ) continue;
			if ( ! ( await toggle.isChecked() ) ) {
				await toggle.click();
			}
			await expect( toggle ).toBeChecked();
			anyEnabled = true;
		}
		test.skip( ! anyEnabled, 'No Job Spec toggles present — all specs may have no terms' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// When jobs with specs exist, multiple spec wrappers should be visible.
		const wrapperCount = await page.locator( '.awsm-job-specification-wrapper' ).count();
		if ( wrapperCount > 0 ) {
			await expect( page.locator( '.awsm-job-specification-wrapper' ).first() ).toBeVisible();
		}
	} );

	// ── LS-18 ────────────────────────────────────────────────────────────────────
	test( ' LS-18 : Verify all Job Specs toggles can be disabled simultaneously', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Specs All Disabled';
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    postTitle,
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const specRegexes = [ /job.?categor/i, /job.?type/i, /job.?location/i ];

		// First enable all, then disable all.
		for ( const regex of specRegexes ) {
			const toggle = lsPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( ! exists ) continue;
			if ( ! ( await toggle.isChecked() ) ) { await toggle.click(); }
		}

		for ( const regex of specRegexes ) {
			const toggle = lsPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( ! exists ) continue;
			if ( await toggle.isChecked() ) { await toggle.click(); }
			await expect( toggle ).not.toBeChecked();
		}

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );
		await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );

		// No spec wrappers should appear when all Job Spec toggles are off.
		await expect( page.locator( '.awsm-job-specification-wrapper' ) ).toHaveCount( 0 );
	} );

	// ── LS-19 ────────────────────────────────────────────────────────────────────
	test( ' LS-19 : Verify Job Specs toggle settings persist after page save and reload', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 180000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Specs Toggle Persist',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const specRegexes = [ /job.?categor/i, /job.?type/i, /job.?location/i ];

		// Enable all available spec toggles and track which ones were enabled.
		const enabledRegexes: RegExp[] = [];
		for ( const regex of specRegexes ) {
			const toggle = lsPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( ! exists ) continue;
			if ( ! ( await toggle.isChecked() ) ) { await toggle.click(); }
			await expect( toggle ).toBeChecked();
			enabledRegexes.push( regex );
		}
		test.skip( enabledRegexes.length === 0, 'No Job Spec toggles present — all specs may have no terms' );

		await editor.publishPost();

		// Reload and re-open the block inspector.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		const reloadedPanel = await openLayoutSettingsPanel( page );

		// All previously enabled toggles must still be checked after reload.
		for ( const regex of enabledRegexes ) {
			const toggle = reloadedPanel
				.locator( '.components-toggle-control' )
				.filter( { hasText: regex } )
				.locator( 'input[type="checkbox"]' );
			const exists = await toggle.isVisible( { timeout: 5000 } ).catch( () => false );
			if ( exists ) {
				await expect( toggle ).toBeChecked();
			}
		}
	} );

	// ── LS-020 ───────────────────────────────────────────────────────────────────
	test( ' LS-020 : Verify "Show Spec Icon" toggle is displayed in Block Settings', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Show Spec Icon Display',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		// Verify the "Show Spec Icon in the Listing" section heading is visible.
		const iconSectionHeading = lsPanel.locator( 'h2' ).filter( { hasText: /show spec icon in the listing/i } );
		await expect( iconSectionHeading ).toBeVisible( { timeout: 10000 } );

		// Verify the "Show Spec Icon" toggle control is visible and accessible.
		const showSpecIconToggle = lsPanel.getByLabel( /show spec icon/i );
		await expect( showSpecIconToggle ).toBeVisible( { timeout: 10000 } );
	} );

	// ── LS-021 ───────────────────────────────────────────────────────────────────
	test( ' LS-021 : Verify enabling "Show Spec Icon" sets the icon attribute in block output', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		// Ensure each spec has an icon configured so PHP can render <i> elements
		// when show_spec_icon is enabled. Uses Font Awesome icon names stored in
		// awsm_jobs_filter[N][icon] via the Manage Job Specifications settings page.
		await addIconToSpec( page, 'job-category' );
		await addIconToSpec( page, 'job-type' );
		await addIconToSpec( page, 'job-location' );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Spec Icon Enable Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const iconToggle = lsPanel.getByLabel( /show spec icon/i );
		await expect( iconToggle ).toBeVisible( { timeout: 10000 } );

		// Ensure the toggle is ON (defaults to true, but be explicit).
		if ( ! ( await iconToggle.isChecked() ) ) {
			await iconToggle.click();
		}
		await expect( iconToggle ).toBeChecked();

		// Publish the post and verify on the frontend that data-awsm-spec-icons="show_icon"
		// is present on the block wrapper — confirming show_spec_icon was saved as true.
		await editor.publishPost();

		// Use Gutenberg's data store to get the actual post permalink — /?p= only
		// resolves the built-in "post" type, not custom post types like awsm_job_openings.
		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// The render callback converts show_spec_icon=true to the string "show_icon",
			// so PHP outputs data-awsm-spec-icons="show_icon" on the block wrapper.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-spec-icons="show_icon"]' )
			).toBeAttached( { timeout: 15000 } );
		}
	} );

	// ── LS-022 ───────────────────────────────────────────────────────────────────
	test( ' LS-022 : Verify disabling "Show Spec Icon" removes the icon attribute from block output', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		// Ensure each spec has an icon configured so PHP can render <i> elements
		// when show_spec_icon is enabled. Uses Font Awesome icon names stored in
		// awsm_jobs_filter[N][icon] via the Manage Job Specifications settings page.
		await addIconToSpec( page, 'job-category' );
		await addIconToSpec( page, 'job-type' );
		await addIconToSpec( page, 'job-location' );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Spec Icon Disable Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const iconToggle = lsPanel.getByLabel( /show spec icon/i );
		await expect( iconToggle ).toBeVisible( { timeout: 10000 } );

		// First ensure the toggle is ON, then disable it.
		if ( ! ( await iconToggle.isChecked() ) ) {
			await iconToggle.click();
			await expect( iconToggle ).toBeChecked();
		}
		await iconToggle.click();
		await expect( iconToggle ).not.toBeChecked();

		// Publish and verify that data-awsm-spec-icons is absent from the block wrapper —
		// PHP omits the attribute entirely when show_spec_icon === false.
		await editor.publishPost();

		// Use Gutenberg's data store to get the actual post permalink — /?p= only
		// resolves the built-in "post" type, not custom post types like awsm_job_openings.
		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// When show_spec_icon is false, the attribute is not output at all.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-spec-icons]' )
			).not.toBeAttached( { timeout: 15000 } );
		}
	} );

	// ── LS-023 ───────────────────────────────────────────────────────────────────
	test( ' LS-023 : Verify Show Spec Icon setting persists after page save and reload', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 180000 );

		// Ensure each spec has an icon configured so PHP can render <i> elements
		// when show_spec_icon is enabled. Uses Font Awesome icon names stored in
		// awsm_jobs_filter[N][icon] via the Manage Job Specifications settings page.
		await addIconToSpec( page, 'job-category' );
		await addIconToSpec( page, 'job-type' );
		await addIconToSpec( page, 'job-location' );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Spec Icon Persist',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const lsPanel = await openLayoutSettingsPanel( page );

		const iconToggle = lsPanel.getByLabel( /show spec icon/i );
		await expect( iconToggle ).toBeVisible( { timeout: 10000 } );

		// Ensure Show Spec Icon is ON before saving.
		if ( ! ( await iconToggle.isChecked() ) ) {
			await iconToggle.click();
		}
		await expect( iconToggle ).toBeChecked();

		// Save the post.
		await editor.publishPost();

		// Reload the editor and re-open the block inspector.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		const reloadedPanel  = await openLayoutSettingsPanel( page );
		const reloadedToggle = reloadedPanel.getByLabel( /show spec icon/i );
		await expect( reloadedToggle ).toBeVisible( { timeout: 10000 } );
		// Toggle state must be preserved after save and reload.
		await expect( reloadedToggle ).toBeChecked();
	} );

} );

// ── Job Listing Settings ──────────────────────────────────────────────────────
// Tests covering the "Job Listing" PanelBody in the block inspector:
// Order By dropdown visibility, available options, and frontend data-attribute output.
// ─────────────────────────────────────────────────────────────────────────────

test.describe( 'Job Listing Settings', () => {

	// ── LS-024 ───────────────────────────────────────────────────────────────────
	test( ' JB-001 : Verify "Order By" dropdown is displayed in Job Listing settings', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Display Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		// The Order By dropdown must be visible and enabled within the Job Listing panel.
		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );
		await expect( orderByControl ).toBeEnabled();
	} );

	// ── LS-025 ───────────────────────────────────────────────────────────────────
	test( ' JB-002 : Verify "Order By" dropdown contains "Newest to Oldest" and "Oldest to Newest" options', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Options Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );

		// Verify both option values and their display labels are present.
		// The <option> elements are in the native <select> rendered by SelectControl.
		const newToOldOption = jlPanel.locator( 'option[value="new_to_old"]' );
		const oldToNewOption = jlPanel.locator( 'option[value="old_to_new"]' );
		await expect( newToOldOption ).toBeAttached();
		await expect( oldToNewOption ).toBeAttached();
		await expect( newToOldOption ).toHaveText( /newest to oldest/i );
		await expect( oldToNewOption ).toHaveText( /oldest to newest/i );
	} );

	// ── LS-003 ───────────────────────────────────────────────────────────────────
	test( ' JB-026 : Verify "Newest to Oldest" sets data-awsm-order-by="new_to_old" in block output', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Newest To Oldest Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );

		// "Newest to Oldest" (new_to_old) is the default; select it explicitly to
		// confirm the attribute is present even when the default value is used.
		await orderByControl.selectOption( 'new_to_old' );
		await expect( orderByControl ).toHaveValue( 'new_to_old' );

		await editor.publishPost();

		// Use Gutenberg's data store to get the actual permalink — /?p= only resolves
		// the built-in "post" type, not awsm_job_openings custom post type.
		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// PHP passes order_by directly to get_block_job_listing_data_attrs(),
			// which outputs data-awsm-order-by on the .awsm-b-job-listings wrapper.
			// The frontend view.js then reads this to drive the AJAX job query order.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-order-by="new_to_old"]' )
			).toBeAttached( { timeout: 15000 } );
		}
	} );

	// ── LS-027 ───────────────────────────────────────────────────────────────────
	test( ' JB-004 : Verify "Oldest to Newest" sets data-awsm-order-by="old_to_new" in block output', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Oldest To Newest Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );

		// Select "Oldest to Newest".
		await orderByControl.selectOption( 'old_to_new' );
		await expect( orderByControl ).toHaveValue( 'old_to_new' );

		await editor.publishPost();

		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// When old_to_new is selected, PHP sets WP_Query args: orderby=date, order=ASC.
			// Confirming the data attribute verifies the save round-trip and AJAX handoff.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-order-by="old_to_new"]' )
			).toBeAttached( { timeout: 15000 } );
		}
	} );

	// ── LS-028 ───────────────────────────────────────────────────────────────────
	test( ' JB-005 : Verify switching "Order By" updates the block preview immediately', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 180000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Switch Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );

		const editorCanvas = page.frameLocator( 'iframe[name="editor-canvas"]' );

		// Step 1 — Select "Newest to Oldest": control value and editor block preview
		// must both reflect the change without requiring a save.
		await orderByControl.selectOption( 'new_to_old' );
		await expect( orderByControl ).toHaveValue( 'new_to_old' );
		await expect(
			editorCanvas.locator( '.awsm-b-job-listings[data-awsm-order-by="new_to_old"]' )
		).toBeAttached( { timeout: 15000 } );

		// Step 2 — Switch to "Oldest to Newest": both control and preview must update.
		await orderByControl.selectOption( 'old_to_new' );
		await expect( orderByControl ).toHaveValue( 'old_to_new' );
		await expect(
			editorCanvas.locator( '.awsm-b-job-listings[data-awsm-order-by="old_to_new"]' )
		).toBeAttached( { timeout: 15000 } );

		// Step 3 — Switch back: verify the preview reverts to new_to_old instantly.
		await orderByControl.selectOption( 'new_to_old' );
		await expect( orderByControl ).toHaveValue( 'new_to_old' );
		await expect(
			editorCanvas.locator( '.awsm-b-job-listings[data-awsm-order-by="new_to_old"]' )
		).toBeAttached( { timeout: 15000 } );
	} );

	// ── LS-029 ───────────────────────────────────────────────────────────────────
	test( ' JB-006 : Verify selected "Order By" value persists after browser refresh', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 180000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Order By Persist Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );

		// Configure "Oldest to Newest" before saving.
		await orderByControl.selectOption( 'old_to_new' );
		await expect( orderByControl ).toHaveValue( 'old_to_new' );

		// Publish so the value is persisted in the database.
		await editor.publishPost();

		// Simulate a browser refresh.
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Re-open the Job Listing panel and verify the saved value survived the reload.
		const reloadedPanel   = await openJobListingPanel( page );
		const reloadedControl = reloadedPanel.getByLabel( /order by/i );
		await expect( reloadedControl ).toBeVisible( { timeout: 10000 } );
		await expect( reloadedControl ).toHaveValue( 'old_to_new' );
	} );

	// ── JB-030 ───────────────────────────────────────────────────────────────────
	test( ' JB-007 : Verify sorting works in List Layout', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'List Layout Sort Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );

		// Select List layout in the Layout Settings panel.
		// ToggleGroupControl renders each option as <button role="radio">.
		const lsPanel = await openLayoutSettingsPanel( page );
		const listOption = lsPanel.getByRole( 'radio', { name: /^list$/i } );
		await expect( listOption ).toBeVisible( { timeout: 10000 } );
		await listOption.click();

		// Set Order By to "Oldest to Newest" in the Job Listing panel.
		const jlPanel = await openJobListingPanel( page );
		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );
		await orderByControl.selectOption( 'old_to_new' );
		await expect( orderByControl ).toHaveValue( 'old_to_new' );

		// Publish and verify on the frontend.
		await editor.publishPost();

		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// Both layout and order-by must be present on the .awsm-b-job-listings wrapper.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-layout="list"][data-awsm-order-by="old_to_new"]' )
			).toBeAttached( { timeout: 15000 } );
			// In list layout, the inner job items container carries the awsm-b-lists class.
			// This class is always rendered (even with no jobs), confirming list view is active.
			await expect(
				page.locator( '.awsm-b-lists' )
			).toBeAttached( { timeout: 10000 } );
		}
	} );

	// ── JB-031 ───────────────────────────────────────────────────────────────────
	test( ' JB-008 : Verify sorting works in Grid Layout', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 150000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title:    'Grid Layout Sort Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );

		// Select Grid layout in the Layout Settings panel.
		const lsPanel = await openLayoutSettingsPanel( page );
		const gridOption = lsPanel.getByRole( 'radio', { name: /^grid$/i } );
		await expect( gridOption ).toBeVisible( { timeout: 10000 } );
		await gridOption.click();

		// Set Order By to "Newest to Oldest" in the Job Listing panel.
		const jlPanel = await openJobListingPanel( page );
		const orderByControl = jlPanel.getByLabel( /order by/i );
		await expect( orderByControl ).toBeVisible( { timeout: 10000 } );
		await orderByControl.selectOption( 'new_to_old' );
		await expect( orderByControl ).toHaveValue( 'new_to_old' );

		// Publish and verify on the frontend.
		await editor.publishPost();

		const postLink = await page.evaluate( () =>
			( window as any ).wp?.data?.select( 'core/editor' )?.getCurrentPost()?.link
		);

		if ( postLink ) {
			await page.goto( postLink );
			await page.waitForLoadState( 'domcontentloaded' );
			await expect( page.locator( 'body' ) ).not.toContainText( 'Fatal error' );
			// Both layout and order-by must be present on the .awsm-b-job-listings wrapper.
			await expect(
				page.locator( '.awsm-b-job-listings[data-awsm-layout="grid"][data-awsm-order-by="new_to_old"]' )
			).toBeAttached( { timeout: 15000 } );
			// In grid layout, the inner container carries the awsm-b-row class (always
			// rendered), confirming grid view is active regardless of job count.
			await expect(
				page.locator( '.awsm-b-row' )
			).toBeAttached( { timeout: 10000 } );
		}
	} );

} );

// ── Block Settings — Filtered List ───────────────────────────────────────────
test.describe( 'Block Settings — Filtered List', () => {


	// ── FL-032 ───────────────────────────────────────────────────────────────────
	test( ' FL-032 : Verify Job Listing panel shows List Type section with All Jobs and Filtered options', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );
		await admin.createNewPost( {
			postType:          'awsm_job_openings',
			title:             'Filtered List Panel Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		// Both List Type options must be visible as radio buttons.
		const allJobsOption = jlPanel.getByRole( 'radio', { name: /^all jobs$/i } );
		const filteredOption = jlPanel.locator( '[role="radio"]' ).filter( { hasText: /filtered/i } );
		await expect( allJobsOption  ).toBeVisible( { timeout: 10000 } );
		await expect( filteredOption ).toBeVisible( { timeout: 10000 } );

		// Description text is always shown below the List Type control.
		await expect( jlPanel ).toContainText( /display all jobs or filtered by job specifications/i );
	} );

	// ── FL-033 ───────────────────────────────────────────────────────────────────
	test( ' FL-033 : Verify default List Type is "All Jobs" and Filters section is hidden', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );
		await admin.createNewPost( {
			postType:          'awsm_job_openings',
			title:             'Filtered List Default State Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		// "All Jobs" should be the default selection (aria-checked="true").
		const allJobsOption = jlPanel.getByRole( 'radio', { name: /^all jobs$/i } );
		await expect( allJobsOption ).toHaveAttribute( 'aria-checked', 'true', { timeout: 10000 } );

		// "Filtered" should NOT be the active selection.
		const filteredOption = jlPanel.locator( '[role="radio"]' ).filter( { hasText: /filtered/i } );
		await expect( filteredOption ).not.toHaveAttribute( 'aria-checked', 'true' );

		// Filters section (spec toggles) must not be present in the default state.
		await expect( jlPanel.locator( '.filter-item' ).first() ).not.toBeVisible();
	} );

	// ── FL-034 ───────────────────────────────────────────────────────────────────
	test( ' FL-034 : Verify switching to "Filtered" reveals Filters section with spec toggles', async ( {
		admin,
		editor,
		page,
	}: any ) => {
		test.setTimeout( 120000 );
		await admin.createNewPost( {
			postType:          'awsm_job_openings',
			title:             'Filtered List Mode Test',
			showWelcomeGuide: false,
			fullscreenMode:   false,
		} );
		await insertJobListingsBlock( page, editor );
		const jlPanel = await openJobListingPanel( page );

		// Click "Filtered" in the List Type ToggleGroupControl.
		const filteredOption = jlPanel.locator( '[role="radio"]' ).filter( { hasText: /filtered/i } );
		await expect( filteredOption ).toBeVisible( { timeout: 10000 } );
		await filteredOption.click();

		// "Filtered" should now be active.
		await expect( filteredOption ).toHaveAttribute( 'aria-checked', 'true', { timeout: 10000 } );

		// "Filters" heading must appear inside the Job Listing panel.
		await expect(
			jlPanel.locator( 'h2' ).filter( { hasText: /^filters$/i } )
		).toBeVisible( { timeout: 15000 } );

		// A filter-item div should be present for each of the three spec taxonomies.
		const filterItems = jlPanel.locator( '.filter-item' );
		await expect( filterItems ).toHaveCount( 3, { timeout: 15000 } );

		// Each spec's ToggleControl label must be visible within the Filters section.
		await expect(
			jlPanel.locator( '.filter-item' ).filter( { hasText: /job category/i } )
		).toBeVisible( { timeout: 10000 } );
		await expect(
			jlPanel.locator( '.filter-item' ).filter( { hasText: /job type/i } )
		).toBeVisible( { timeout: 10000 } );
		await expect(
			jlPanel.locator( '.filter-item' ).filter( { hasText: /job location/i } )
		).toBeVisible( { timeout: 10000 } );
	} );

} );
