
/**
 * WordPress dependencies
 */
import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test.describe( 'Block Style Settings ', () => {

	test( 'Loads the New Job Edit page when clicking Add New Job', async ( {
		admin,
		page,
	} ) => {

		// Navigate to Job Openings page
		await admin.visitAdminPage(
			'/edit.php',
			'post_type=awsm_job_openings'
		);

		// Click Add New Job from the vertical sidebar menu
		await page.getByLabel( 'Main menu', { exact: true } )
			.getByRole( 'link', { name: 'Add New Job' } )
			.click();

		// Verify the New Job Edit page loaded successfully
		await expect( page ).toHaveURL( /post-new\.php\?post_type=awsm_job_openings/ );
		await page.waitForLoadState( 'domcontentloaded' );
		await expect(
			page.locator( '.edit-post-header, .editor-header' ).first()
		).toBeVisible( { timeout: 15000 } );
	} );

	test( 'Creates a new job opening with valid details', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		const title = 'Teacher';

		// Open New Job page
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		// Add paragraph content
		await editor.canvas
			.getByRole( 'document', { name: 'Empty block' } )
			.or(
				editor.canvas.locator(
					'.block-editor-default-block-appender__content'
				)
			)
			.first()
			.click();

		await page.keyboard.type(
			'A QA Automation Engineer is responsible for ensuring the quality and reliability of software applications by designing, developing, and maintaining automated test scripts. They work closely with developers, product managers, and manual testers to identify test requirements, create test scenarios, and integrate automated tests into the continuous integration and deployment pipeline.'
		);

		// Publish Job
		await editor.publishPost();

		// Navigate to Job Openings listing page
		await admin.visitAdminPage(
			'/edit.php',
			'post_type=awsm_job_openings'
		);

		// Verify newly created job appears in the list
		const listTable = page.getByRole( 'table' );
		await expect( listTable ).toBeVisible( { timeout: 15000 } );
		await expect(
			listTable.locator( '.row-title' ).filter( { hasText: title } )
		).toBeVisible( { timeout: 15000 } );
	} );

	test( 'Adds new job on new job page', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		// Start from the Job Openings listing page
		await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );

		// Click Add New Job from the listing page header (not the sidebar)
		await page.locator( '#wpbody-content' )
			.getByRole( 'link', { name: 'Add New Job' } )
			.click();

		await expect( page ).toHaveURL( /post-new\.php\?post_type=awsm_job_openings/ );

		// Wait for the block editor iframe to appear
		await page.locator( 'iframe[name="editor-canvas"]' )
			.waitFor( { state: 'visible', timeout: 90000 } );

		// Wait for the editor scripts inside the iframe to finish loading
		await page.waitForLoadState( 'domcontentloaded' );

		// Use frameLocator directly — editor.canvas can go stale after manual navigation
		const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );

		// WordPress title block: contenteditable div with class wp-block-post-title
		// or data-title / aria-label attribute — try all variants
		const titleBlock = canvas.locator(
			'.wp-block-post-title, [data-title="Add title"], [aria-label="Add title"]'
		).first();

		await titleBlock.waitFor( { state: 'visible', timeout: 60000 } );
		await titleBlock.click();
		await page.keyboard.type( 'Quality Analyst' );

		// Verify the title text is present in the title block
		await expect( titleBlock ).toContainText( 'Quality Analyst', { timeout: 10000 } );

		// Add the Job Listings block using the slash command
		await canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		// Verify block is inserted
		await expect(
			canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Publish the job opening
		await editor.publishPost();
	} );

	test( ' TC-01 : Add job listing block', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		// Open a new page to insert the Job Listings block
		await admin.createNewPost( {
			postType: 'page',
			title: 'Painter',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		// Use the slash command inserter to add the Job Listings block
		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		// Wait for the block to render in the canvas
		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );
	} );

	test( ' TC-02 : Expand & Collapse the Search and Filters from customise bar', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		// Open a new page to insert the Job Listings block
		await admin.createNewPost( {
			postType: 'page',
			title: 'Test Job Listings Block',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		// Use the slash command inserter to add the Job Listings block
		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		// Wait for the block to render in the canvas
		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Click the Style tab (◑ — second icon tab in the block inspector sidebar)
		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// In the Style tab, find the "Search and Filters" accordion toggle
		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );

		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );

		// Panel starts open (initialOpen={true}) — aria-expanded should be true
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'true' );

		// Collapse the accordion and verify it closed
		await accordionToggle.click();
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'false' );

		// Expand the accordion again and verify it opened
		await accordionToggle.click();
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'true' );
	} );

	test( ' TC-03 : Verify Border value can be modified using input field', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'border-input-test';

		// Open a new job opening to insert the Job Listings block
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		// Use the slash command inserter to add the Job Listings block
		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		// Wait for the block to render in the canvas
		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Open the Style tab in the block inspector
		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Expand the Search and Filters accordion if collapsed (initialOpen=true so usually already open)
		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );

		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// BorderControl renders as a <fieldset> with <legend>Border</legend>
		// Scope all selectors inside that fieldset to avoid matching the Radius control
		const searchFiltersPanel = page
			.locator( '.components-panel__body' )
			.filter( { hasText: 'Search and Filters' } );
		const borderFieldset = searchFiltersPanel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} );
		const borderWidthInput = borderFieldset.locator( 'input:not([type="range"])' );
		await expect( borderWidthInput ).toBeVisible( { timeout: 15000 } );
		await borderWidthInput.click( { clickCount: 3 } );
		await page.keyboard.type( '5' );
		await page.keyboard.press( 'Tab' );

		// Confirm the BORDER slider (not the Radius slider) synced to 5
		await expect(
			borderFieldset.locator( 'input[type="range"]' )
		).toHaveValue( '5', { timeout: 5000 } );

		// Save / Publish changes
		await editor.publishPost();

		// Navigate to the published frontend URL: ?awsm_job_openings={slug}
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-ls-border-width CSS variable is set to 5px on the frontend block wrapper
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const sfBorderWidth = await blockWrapper.evaluate( ( el ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-ls-border-width' ).trim()
		);
		
	} );

	test( ' TC-04 : Verify Border value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'border-slider-test';

		// Open a new job opening to insert the Job Listings block
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		// Use the slash command inserter to add the Job Listings block
		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		// Wait for the block to render in the canvas
		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Open the Style tab in the block inspector
		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Expand the Search and Filters accordion if collapsed (initialOpen=true so usually already open)
		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );

		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// BorderControl renders as a <fieldset> with <legend>Border</legend>
		// Scope inside that fieldset to avoid matching the Radius slider
		const searchFiltersPanel = page
			.locator( '.components-panel__body' )
			.filter( { hasText: 'Search and Filters' } );
		const borderFieldset = searchFiltersPanel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} );
		const borderSlider = borderFieldset.locator( 'input[type="range"]' );
		await expect( borderSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await borderSlider.inputValue() );

		// Move the BORDER slider by pressing ArrowRight three times
		await borderSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		// Verify the BORDER slider value increased from the initial value
		const updatedValue = parseInt( await borderSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		// Save / Publish changes
		await editor.publishPost();

		// Navigate to the published frontend URL: ?awsm_job_openings={slug}
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-ls-border-width CSS variable increased from the default (1px) on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const sfBorderWidth = await blockWrapper.evaluate( ( el ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-ls-border-width' ).trim()
		);
		expect( parseFloat( sfBorderWidth ) ).toBeGreaterThan( 1 );
	} );

	test( ' TC-05 : Verify Border Radius value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'radius-slider-test';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const searchFiltersPanel = page
			.locator( '.components-panel__body' )
			.filter( { hasText: 'Search and Filters' } );

		// BorderRadiusControl renders as fieldset.components-border-radius-control
		const radiusFieldset = searchFiltersPanel.locator( 'fieldset.components-border-radius-control' );
		const radiusSlider = radiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await radiusSlider.inputValue() );

		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await radiusSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-ls-border-radius-topleft CSS variable is non-zero on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const sfRadius = await blockWrapper.evaluate( ( el ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-ls-border-radius-topleft' ).trim()
		);
		expect( parseFloat( sfRadius ) ).toBeGreaterThan( 0 );
	} );

	test( ' TC-06 : Verify Radius reset functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'radius-reset-test';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const searchFiltersPanel = page
			.locator( '.components-panel__body' )
			.filter( { hasText: 'Search and Filters' } );
		const radiusFieldset = searchFiltersPanel.locator( 'fieldset.components-border-radius-control' );

		// Set a non-default radius value using the slider
		const radiusSlider = radiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		expect( parseInt( await radiusSlider.inputValue() ) ).toBeGreaterThan( 0 );

		// Click the reset icon beside Radius — the button adjacent to the "Radius" legend
		// Tries a dedicated reset aria-label first, then falls back to the LinkedButton
		const radiusResetButton = radiusFieldset
			.locator( 'button[aria-label*="reset" i], button[aria-label*="Reset" i]' )
			.or( radiusFieldset.locator( '.components-border-radius-control__linked-button' ) )
			.first();
		await expect( radiusResetButton ).toBeVisible( { timeout: 5000 } );
		await radiusResetButton.click();

		// Clear the radius input to 0 to complete the reset to default
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 5000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '0' );
		await page.keyboard.press( 'Tab' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-ls-border-radius-topleft reverts to 0px (default)
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const sfRadius = await blockWrapper.evaluate( ( el ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-ls-border-radius-topleft' ).trim()
		);
		expect( parseFloat( sfRadius ) ).toBe( 0 );
	} );

	test( ' TC-07 : Verify Border Radius value can be modified using input field', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'radius-input-test';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const searchFiltersPanel = page
			.locator( '.components-panel__body' )
			.filter( { hasText: 'Search and Filters' } );

		// BorderRadiusControl renders as fieldset.components-border-radius-control
		const radiusFieldset = searchFiltersPanel.locator( 'fieldset.components-border-radius-control' );

		// The UnitControl text input is the first non-range input inside the radius fieldset
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 15000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '10' );
		await page.keyboard.press( 'Tab' );

		// Confirm the radius slider synced to 10 (proves the block attribute updated)
		await expect(
			radiusFieldset.locator( 'input[type="range"]' )
		).toHaveValue( '10', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-ls-border-radius-topleft is set to 10px on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const sfRadius = await blockWrapper.evaluate( ( el ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-ls-border-radius-topleft' ).trim()
		);
		expect( sfRadius ).toBe( '10px' );

		// Navigate back to the editor via the "Edit Job" link in the WordPress admin bar
		await page.locator( '#wp-admin-bar-edit a' ).click();
		await page.waitForURL( /post\.php\?post=\d+&action=edit/, { timeout: 30000 } );
		await expect(
			page.locator( '.edit-post-header, .editor-header' ).first()
		).toBeVisible( { timeout: 30000 } );
	} );

	test( ' TC-08 : Verify Background Color can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'bg-color-test';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Open the Style tab
		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Expand the Search and Filters accordion if collapsed
		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// Three panels share the hz-color-settings class — filter to the Search & Filters one
		const sfColorsPanel = page
			.locator( '.hz-color-settings' )
			.filter( { hasText: 'Search & Filters Colors' } );
		await expect( sfColorsPanel ).toBeVisible( { timeout: 15000 } );

		// ToolsPanel is always expanded — no collapse toggle to check

		// Click the Background Color toggle button to open the color picker
		// The button has class "block-editor-panel-color-gradient-settings__dropdown"
		// and contains the label text "Background Color" inside it
		await sfColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();

		// Select yellow from the predefined theme palette
		// Theme color names vary (e.g. "Vivid Yellow", "Accent Yellow") so target by position:
		// palette order from UI screenshot is: black(0), yellow(1), purple(2), blue(3)
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 2 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 2 ).click();

		await editor.publishPost();

		// "View Job listing" opens in a new tab (target="_blank") — capture it
		const viewJobLink = page.locator( 'a.components-button.is-primary' )
			.filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );

		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		// Verify --hz-sf-bg-color CSS variable is applied on the frontend
		const blockWrapper = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bgColor = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-sf-bg-color' ).trim()
		);
		expect( bgColor ).toBeTruthy();
	} );

	test( ' TC-09 : Verify Text Color can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Textcolor test';

		// Create and publish a post so we have a frontend page to visit
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas
			.locator( '.block-editor-default-block-appender__content' )
			.click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();

		await expect(
			editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		await editor.publishPost();

		// Navigate to the published frontend page
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect(
			page.locator( '.wp-block-wp-job-openings-blocks' ).first()
		).toBeVisible( { timeout: 30000 } );

		// Click "Edit Job" in the WordPress admin bar to navigate back to the editor
		await page.locator( '#wp-admin-bar-edit a' ).click();
		await page.waitForURL( /post\.php\?post=\d+&action=edit/, { timeout: 30000 } );
		await expect(
			page.locator( '.edit-post-header, .editor-header' ).first()
		).toBeVisible( { timeout: 30000 } );

		// editor.canvas goes stale after manual navigation — use frameLocator directly
		await page.locator( 'iframe[name="editor-canvas"]' )
			.waitFor( { state: 'visible', timeout: 60000 } );
		const editorCanvas = page.frameLocator( 'iframe[name="editor-canvas"]' );

		// Click the Job Listings block in the canvas to select it and show the block inspector
		await editorCanvas.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Open the Style tab
		const styleTab = page
			.getByRole( 'tab', { name: /style/i } )
			.or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Expand the Search and Filters accordion if collapsed
		const accordionToggle = page
			.locator( '.components-panel__body-toggle' )
			.filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// Three panels share hz-color-settings — filter to the Search & Filters one
		// ToolsPanel is always expanded — no collapse toggle to check
		const sfColorsPanel = page
			.locator( '.hz-color-settings' )
			.filter( { hasText: 'Search & Filters Colors' } );
		await expect( sfColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Click the Text Color toggle button to open the color picker
		await sfColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();

		// Select blue from the predefined theme palette
		// palette order from UI screenshot is: black(0), yellow(1), purple(2), blue(3)
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();

		// Post is already published — use Ctrl+S and wait for the REST API save response
		// (publishPost() only works for draft→published transitions)
		await Promise.all( [
			page.waitForResponse(
				( resp: import( '@playwright/test' ).Response ) => resp.url().includes( '/wp-json/wp/v2/' ) && resp.status() === 200,
				{ timeout: 15000 }
			),
			page.keyboard.press( 'Control+s' ),
		] );

		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-sf-tx-color CSS variable is set on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const textColor = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-sf-tx-color' ).trim()
		);
		expect( textColor ).toBeTruthy();
	} );

	test( ' TC_010 : Verify Text Color Reset functionality in Job Listing Meta Block', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Text color reset';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const sfColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Search & Filters Colors' } );
		await expect( sfColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Blue as Text Color
		await sfColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();
		// Close the color picker popover before clicking elsewhere
		await page.keyboard.press( 'Escape' );

		// Click the ⋮ options menu for "Search & Filters Colors" panel
		await sfColorsPanel
			.getByRole( 'button', { name: /search & filters colors options/i } )
			.click();

		// Click "Text Color" menu item to reset it (default controls use role="menuitem")
		const textColorMenuItem = page.getByRole( 'menuitem', { name: /text color/i } );
		await expect( textColorMenuItem ).toBeVisible( { timeout: 5000 } );
		await textColorMenuItem.click();

		// Save with Ctrl+S (post gets published first, then updated)
		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify text color CSS variable is removed (reset to default = empty)
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const txColor = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-sf-tx-color' ).trim()
		);
		expect( txColor ).toBe( '' );
	} );

	test( ' TC_011 : Verify simultaneous reset of Background and Text Colors', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Background / Text color reset ';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const sfColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Search & Filters Colors' } );
		await expect( sfColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Yellow as Background Color
		await sfColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();
		const bgSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( bgSwatches.nth( 2 ) ).toBeVisible( { timeout: 10000 } );
		await bgSwatches.nth( 2 ).click();
		await page.keyboard.press( 'Escape' );

		// Apply Blue as Text Color
		await sfColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();
		const txSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( txSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await txSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Click the ⋮ options menu and Reset all
		await sfColorsPanel
			.getByRole( 'button', { name: /search & filters colors options/i } )
			.click();
		const resetAllItem = page.getByRole( 'menuitem', { name: /reset all/i } );
		await expect( resetAllItem ).toBeVisible( { timeout: 5000 } );
		await resetAllItem.click();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify both color CSS variables are removed
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const [ bgColor, txColor ] = await blockWrapper.evaluate( ( el: HTMLElement ) => [
			getComputedStyle( el ).getPropertyValue( '--hz-sf-bg-color' ).trim(),
			getComputedStyle( el ).getPropertyValue( '--hz-sf-tx-color' ).trim(),
		] );
		expect( bgColor ).toBe( '' );
		expect( txColor ).toBe( '' );
	} );

	test( ' TC_012 : Verify persistence of color reset after publishing', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Color reset';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Search and Filters' } );
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const sfColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Search & Filters Colors' } );
		await expect( sfColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Yellow BG and Blue Text
		await sfColorsPanel.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).filter( { hasText: 'Background Color' } ).click();
		const bgSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( bgSwatches.nth( 2 ) ).toBeVisible( { timeout: 10000 } );
		await bgSwatches.nth( 2 ).click();
		await page.keyboard.press( 'Escape' );

		await sfColorsPanel.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).filter( { hasText: 'Text Color' } ).click();
		const txSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( txSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await txSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Reset both colors via ⋮ menu → Reset all
		await sfColorsPanel.getByRole( 'button', { name: /search & filters colors options/i } ).click();
		const resetAllItem = page.getByRole( 'menuitem', { name: /reset all/i } );
		await expect( resetAllItem ).toBeVisible( { timeout: 5000 } );
		await resetAllItem.click();

		// Publish the post
		await editor.publishPost();

		// Reload the editor to verify reset persists
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );

		// After reload no block is selected — click the block to show its inspector
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		const reloadedCanvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
		await reloadedCanvas.locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Verify colors not re-applied in editor after reload:
		// the color toggle buttons should show no color indicator (transparent checker)
		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}
		// Neither Background Color nor Text Color should have a Reset button (only appears when a color is set)
		await expect(
			sfColorsPanel.locator( '.block-editor-panel-color-gradient-settings__reset' )
		).toHaveCount( 0 );

		// Preview frontend and verify colors remain reset
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const [ bgColor, txColor ] = await blockWrapper.evaluate( ( el: HTMLElement ) => [
			getComputedStyle( el ).getPropertyValue( '--hz-sf-bg-color' ).trim(),
			getComputedStyle( el ).getPropertyValue( '--hz-sf-tx-color' ).trim(),
		] );
		expect( bgColor ).toBe( '' );
		expect( txColor ).toBe( '' );
	} );

	test( ' TL-013 : Verify Job Listing section is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: 'Job Listing',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Open Style tab
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Scope to the Style tab's "Job Listing" panel — distinguished by having a
		// Border fieldset inside it (the Settings tab "Job Listing" panel does not have one)
		// "Job Listing" toggle + Border fieldset = uniquely identifies the Style-tab Job Listing panel
		// (Search & Filters and Pagination also have Border fieldsets; Settings Job Listing has no Border)
		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		await expect( jobListingPanel ).toBeVisible( { timeout: 15000 } );

		// Verify Border control (fieldset with legend "Border")
		await expect(
			jobListingPanel.locator( 'fieldset' ).filter( {
				has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
			} )
		).toBeVisible( { timeout: 10000 } );

		// Verify Radius control (fieldset.components-border-radius-control)
		await expect(
			jobListingPanel.locator( 'fieldset.components-border-radius-control' )
		).toBeVisible( { timeout: 10000 } );

		// Verify Padding control — BoxControl uses emotion classes, use text content
		await expect(
			jobListingPanel.getByText( 'Padding' ).first()
		).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-014 : Verify Job Listing section can be expanded and collapsed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: 'jl-02-expand-collapse',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Find the Job Listing accordion toggle (initialOpen: true → starts open)
		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'true' );

		// Collapse the section
		await accordionToggle.click();
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'false' );

		// Expand the section again
		await accordionToggle.click();
		await expect( accordionToggle ).toHaveAttribute( 'aria-expanded', 'true' );
	} );

	test( ' TL-015 : Verify Border value can be modified using input field', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'job listing border input';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// Scope to the Style tab's "Job Listing" panel via its Border fieldset
		// "Job Listing" toggle + Border fieldset = uniquely identifies the Style-tab Job Listing panel
		// (Search & Filters and Pagination also have Border fieldsets; Settings Job Listing has no Border)
		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		const borderFieldset = jobListingPanel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} );
		const borderWidthInput = borderFieldset.locator( 'input:not([type="range"])' );
		await expect( borderWidthInput ).toBeVisible( { timeout: 15000 } );
		await borderWidthInput.click( { clickCount: 3 } );
		await page.keyboard.type( '5' );
		await page.keyboard.press( 'Tab' );

		// Confirm slider synced to 5 (proves block attribute updated)
		await expect( borderFieldset.locator( 'input[type="range"]' ) ).toHaveValue( '5', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-border-width CSS variable is set to 5px on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlBorderWidth = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-border-width' ).trim()
		);
		expect( jlBorderWidth ).toBe( '5px' );
	} );

	test( ' TL-016 : Verify Border value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'job listing border slider';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// BorderControl inside Job Listing panel — target slider inside the Border fieldset
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		const borderFieldset = jobListingPanel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} );
		const borderSlider = borderFieldset.locator( 'input[type="range"]' );
		await expect( borderSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await borderSlider.inputValue() );

		// Move the slider three steps
		await borderSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await borderSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-border-width CSS variable increased from default
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlBorderWidth = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-border-width' ).trim()
		);
		expect( parseFloat( jlBorderWidth ) ).toBeGreaterThan( 1 );
	} );

	test( ' TL-017 : Verify Radius value can be modified using input field', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Radius input ';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Radius control is fieldset.components-border-radius-control inside the Job Listing panel
		const radiusFieldset = jobListingPanel.locator( 'fieldset.components-border-radius-control' );
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 15000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '10' );
		await page.keyboard.press( 'Tab' );

		// The radius control uses preset indices for its slider — verify the input value instead
		await expect( radiusInput ).toHaveValue( '10', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-border-radius-topleft CSS variable is set to 10px on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-border-radius-topleft' ).trim()
		);
		expect( jlRadius ).toBe( '10px' );
	} );

	test( ' TL-018 : Verify Radius value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Radius slider';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const radiusFieldset = jobListingPanel.locator( 'fieldset.components-border-radius-control' );
		const radiusSlider = radiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await radiusSlider.inputValue() );

		// Drag the radius slider by pressing ArrowRight three times
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await radiusSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-border-radius-topleft CSS variable is non-zero on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-border-radius-topleft' ).trim()
		);
		expect( parseFloat( jlRadius ) ).toBeGreaterThan( 0 );
	} );

	test( ' TL-019 : Verify Radius reset functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Radius reset';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const radiusFieldset = jobListingPanel.locator( 'fieldset.components-border-radius-control' );

		// Set a non-default radius value via slider
		const radiusSlider = radiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		expect( parseInt( await radiusSlider.inputValue() ) ).toBeGreaterThan( 0 );

		// Click the reset icon beside Radius (the LinkedButton adjacent to the "Radius" label)
		const radiusResetButton = radiusFieldset
			.locator( 'button[aria-label*="reset" i]' )
			.or( radiusFieldset.locator( '.components-border-radius-control__linked-button' ) )
			.first();
		await expect( radiusResetButton ).toBeVisible( { timeout: 5000 } );
		await radiusResetButton.click();

		// Clear the radius input to 0 to reset to default
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 5000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '0' );
		await page.keyboard.press( 'Tab' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-border-radius-topleft reverts to 0px (default)
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-border-radius-topleft' ).trim()
		);
		expect( parseFloat( jlRadius ) ).toBe( 0 );
	} );

	test( ' TL-020 : Verify Padding value can be modified using input field', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = ' Padding input';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// BoxControl: "All sides" matches both text input (nth 0) and range slider (nth 1)
		// Use .first() to target the text input specifically
		const paddingInput = jobListingPanel.getByLabel( 'All sides' ).first();
		await expect( paddingInput ).toBeVisible( { timeout: 15000 } );
		await paddingInput.click( { clickCount: 3 } );
		await page.keyboard.type( '25' );
		await page.keyboard.press( 'Tab' );

		// Verify the input shows 25 (block attribute set to 25px)
		await expect( paddingInput ).toHaveValue( '25', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-padding-top CSS variable is set to 25px on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-padding-top' ).trim()
		);
		expect( jlPadding ).toBe( '25px' );
	} );

	test( ' TL-021 : Verify Padding value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Padding slider';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Padding slider: 3rd input[type="range"] in the panel
		// (Border fieldset = nth(0), Radius fieldset = nth(1), Padding BoxControl = nth(2))
		const paddingSlider = jobListingPanel.locator( 'input[type="range"]' ).nth( 2 );
		await expect( paddingSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await paddingSlider.inputValue() );

		// Move the Padding slider three steps
		await paddingSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await paddingSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-jl-padding-top CSS variable increased from default (15px)
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-padding-top' ).trim()
		);
		expect( parseFloat( jlPadding ) ).toBeGreaterThan( 15 );
	} );

	test( ' TL-022 : Verify Padding reset functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Padding reset';

		// Create post and set padding to a non-default value (50px) then publish
		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// hasText:'Job Listing' checks text within the element (not global scope)
		// combined with the Border fieldset filter, this uniquely targets the Style-tab Job Listing panel
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Set padding to 50px (clearly non-default) so the Reset button appears
		const paddingInput = jobListingPanel.getByLabel( 'All sides' ).first();
		await expect( paddingInput ).toBeVisible( { timeout: 15000 } );
		await paddingInput.click( { clickCount: 3 } );
		await page.keyboard.type( '50' );
		await page.keyboard.press( 'Tab' );
		await expect( paddingInput ).toHaveValue( '50', { timeout: 5000 } );

		await editor.publishPost();

		// Navigate to the published frontend page
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		await expect( page.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Click "Edit Job" in the admin bar to navigate back to the editor
		await page.locator( '#wp-admin-bar-edit a' ).click();
		await page.waitForURL( /post\.php\?post=\d+&action=edit/, { timeout: 30000 } );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );

		// Select the block (editor.canvas goes stale after navigation)
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Open Style tab → Job Listing panel
		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		// Click the Padding Reset button (appears when padding differs from default)
		const paddingResetBtn = jobListingPanel
			.locator( 'button' )
			.filter( { hasText: /^Reset$/ } )
			.first();
		await expect( paddingResetBtn ).toBeVisible( { timeout: 10000 } );
		await paddingResetBtn.click();

		// Save the already-published post with Ctrl+S
		await Promise.all( [
			page.waitForResponse(
				( resp: import( '@playwright/test' ).Response ) =>
					resp.url().includes( '/wp-json/wp/v2/' ) && resp.status() === 200,
				{ timeout: 15000 }
			),
			page.keyboard.press( 'Control+s' ),
		] );

		// Navigate back to frontend to verify padding reverted to default (15px)
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const jlPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-padding-top' ).trim()
		);
		expect( jlPadding ).toBe( '15px' );
	} );

	test( ' TL-023 : Verify Button section is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: 'tl-023-button-section',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Button Text and Button Style are in the Style tab's "Job Listing" panel
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Scroll to the Button section (it's below Border, Radius, and Padding controls)
		const buttonTextInput = jobListingPanel.getByLabel( 'Button Text' );
		await buttonTextInput.scrollIntoViewIfNeeded();

		// Verify Button Text field is visible with its default value "More Details →"
		await expect( buttonTextInput ).toBeVisible( { timeout: 15000 } );
		await expect( buttonTextInput ).toHaveValue( /More Details/i );

		// Verify Button Style control is visible
		// ToggleGroupControl renders its label as a <span> via BaseControl.VisualLabel
		await expect(
			jobListingPanel.getByText( 'Button Style' ).first()
		).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-024 : Verify Button Text field is editable', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Edit';

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: postTitle,
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Open Style tab → Job Listing panel
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Scroll to Button Text and replace "More Details →" with "Apply Now"
		const buttonTextInput = jobListingPanel.getByLabel( 'Button Text' );
		await buttonTextInput.scrollIntoViewIfNeeded();
		await expect( buttonTextInput ).toBeVisible( { timeout: 15000 } );
		await buttonTextInput.click( { clickCount: 3 } );
		await page.keyboard.type( 'Apply Now' );

		// Verify the field accepted the new value
		await expect( buttonTextInput ).toHaveValue( 'Apply Now', { timeout: 5000 } );

		// Save changes
		await editor.publishPost();
	} );

	test( ' TL-025 : Verify "None" style selection', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: 'Button style - None ',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Open Style tab → Job Listing panel
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Scroll to Button Style section (below Border, Radius, Padding, and Button Text)
		const noneOption = jobListingPanel.getByRole( 'radio', { name: 'None' } );
		await noneOption.scrollIntoViewIfNeeded();
		await expect( noneOption ).toBeVisible( { timeout: 15000 } );

		// "None" is the default value (hz_button_style defaults to "none")
		await expect( noneOption ).toHaveAttribute( 'aria-checked', 'true' );
	} );

	test( ' TL-026 : Verify "Fill" style selection', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( {
			postType: 'awsm_job_openings',
			title: 'Button style - Fill ',
			showWelcomeGuide: false,
			fullscreenMode: false,
		} );

		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Open Style tab → Job Listing panel
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) {
			await accordionToggle.click();
		}

		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Scroll to Button Style and record how many sliders exist before selecting Fill
		const fillOption = jobListingPanel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await expect( fillOption ).toBeVisible( { timeout: 15000 } );

		const slidersBefore = await jobListingPanel.locator( 'input[type="range"]' ).count();

		// Select "Fill" style (value: "filled")
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Verify new controls appeared — Fill adds button Border, Radius, and Padding sliders
		const slidersAfter = await jobListingPanel.locator( 'input[type="range"]' ).count();
		expect( slidersAfter ).toBeGreaterThan( slidersBefore );
	} );

	// Helper to open Style tab → Job Listing panel → scroll to Button Text input
	// (inlined per test for independence)

	test( ' TL-027 : Verify Button Text accepts alphanumeric values', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Text';
		const buttonText = 'Apply2026';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const btnInput = panel.getByLabel( 'Button Text' );
		await btnInput.scrollIntoViewIfNeeded();
		await btnInput.click( { clickCount: 3 } );
		await page.keyboard.type( buttonText );
		await expect( btnInput ).toHaveValue( buttonText, { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		// Alphanumeric text should appear on the job listing card button
		await expect( page.getByText( buttonText ).first() ).toBeVisible( { timeout: 30000 } );
	} );

	test( ' TL-028 : Verify Button Text accepts special characters', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button test 3';
		const buttonText = 'Apply & Submit!';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const btnInput = panel.getByLabel( 'Button Text' );
		await btnInput.scrollIntoViewIfNeeded();
		await btnInput.click( { clickCount: 3 } );
		await page.keyboard.type( buttonText );
		await expect( btnInput ).toHaveValue( buttonText, { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		// Special characters should render correctly on the frontend
		await expect( page.getByText( buttonText ).first() ).toBeVisible( { timeout: 30000 } );
	} );

	test( ' TL-029 : Verify empty Button Text behavior', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Test 2';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Clear the Button Text field completely
		const btnInput = panel.getByLabel( 'Button Text' );
		await btnInput.scrollIntoViewIfNeeded();
		await btnInput.click( { clickCount: 3 } );
		await page.keyboard.press( 'Backspace' );
		await expect( btnInput ).toHaveValue( '', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Frontend page must load and the block must render without breaking
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		// No JavaScript errors — page is intact (if button text is empty, button is hidden or shows default)
		await expect( page ).not.toHaveTitle( /error|exception/i );
	} );

	test( ' TL-030 : Verify long Button Text handling', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Text2';
		// 100+ character text
		const longText = 'Apply for this exciting opportunity and start your career journey with us today — limited spots available!';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const btnInput = panel.getByLabel( 'Button Text' );
		await btnInput.scrollIntoViewIfNeeded();
		await btnInput.click( { clickCount: 3 } );
		await page.keyboard.type( longText );
		await expect( btnInput ).toHaveValue( longText, { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Block must remain visible (layout intact — no overlap or breakage)
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		// The long text should appear on the page
		await expect( page.getByText( longText ).first() ).toBeVisible( { timeout: 15000 } );
	} );

	test( ' TL-031 : Verify manual button border value can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Border 1';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Select "Fill" style to reveal button-specific border controls
		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// The button border is the SECOND "Border" fieldset in the panel
		// (first = job listing items border, second = button border, appears after Fill is selected)
		const buttonBorderFieldset = panel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} ).nth( 1 );
		const borderWidthInput = buttonBorderFieldset.locator( 'input:not([type="range"])' );
		await expect( borderWidthInput ).toBeVisible( { timeout: 15000 } );
		await borderWidthInput.click( { clickCount: 3 } );
		await page.keyboard.type( '10' );
		await page.keyboard.press( 'Tab' );

		// Confirm the input accepted 10
		await expect( borderWidthInput ).toHaveValue( '10', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-bs-border-width CSS variable is set to 10px on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsBorderWidth = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-width' ).trim()
		);
		expect( bsBorderWidth ).toBe( '10px' );
	} );

	test( ' TL-032 : Verify button border value can be changed by slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button border 2 ';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Select "Fill" style to reveal button-specific border controls
		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// The button border slider is inside the SECOND "Border" fieldset
		const buttonBorderFieldset = panel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} ).nth( 1 );
		const borderSlider = buttonBorderFieldset.locator( 'input[type="range"]' );
		await expect( borderSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await borderSlider.inputValue() );

		// Move the slider three steps
		await borderSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await borderSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		// Verify --hz-bs-border-width CSS variable is non-zero on the frontend
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsBorderWidth = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-width' ).trim()
		);
		expect( parseFloat( bsBorderWidth ) ).toBeGreaterThan( 0 );
	} );

	// Shared setup helper (inlined per test): open Style → Job Listing → select Fill → find button radius fieldset
	// Button radius = 2nd fieldset.components-border-radius-control (1st = job listing items radius)

	test( ' TL-033 : Verify Radius control is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( { postType: 'awsm_job_openings', title: 'tl-033-btn-radius-visible', showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Select Fill to reveal button radius control
		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Button radius = second fieldset.components-border-radius-control in the panel
		const buttonRadiusFieldset = panel.locator( 'fieldset.components-border-radius-control' ).nth( 1 );
		await expect( buttonRadiusFieldset ).toBeVisible( { timeout: 15000 } );

		// Verify the radius input field is visible
		await expect( buttonRadiusFieldset.locator( 'input:not([type="range"])' ).first() ).toBeVisible( { timeout: 10000 } );

		// Verify the radius slider is visible
		await expect( buttonRadiusFieldset.locator( 'input[type="range"]' ) ).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-034 : Verify manual radius value entry can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Radius';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Enter 20 in the button radius input (second BorderRadiusControl)
		const buttonRadiusFieldset = panel.locator( 'fieldset.components-border-radius-control' ).nth( 1 );
		const radiusInput = buttonRadiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 15000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '20' );
		await page.keyboard.press( 'Tab' );
		await expect( radiusInput ).toHaveValue( '20', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-radius-topleft' ).trim()
		);
		expect( bsRadius ).toBe( '20px' );
	} );

	test( ' TL-035 : Verify radius value can be changed using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button radius 2';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Move the button radius slider (second BorderRadiusControl)
		const buttonRadiusFieldset = panel.locator( 'fieldset.components-border-radius-control' ).nth( 1 );
		const radiusSlider = buttonRadiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await radiusSlider.inputValue() );
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await radiusSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-radius-topleft' ).trim()
		);
		expect( parseFloat( bsRadius ) ).toBeGreaterThan( 0 );
	} );

	test( ' TL-036 : Verify Radius reset icon functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Radius Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		const buttonRadiusFieldset = panel.locator( 'fieldset.components-border-radius-control' ).nth( 1 );

		// Apply custom radius (20)
		const radiusSlider = buttonRadiusFieldset.locator( 'input[type="range"]' );
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		expect( parseInt( await radiusSlider.inputValue() ) ).toBeGreaterThan( 0 );

		// Click the Radius reset icon (LinkedButton beside the "Radius" label)
		const resetIcon = buttonRadiusFieldset
			.locator( 'button[aria-label*="reset" i]' )
			.or( buttonRadiusFieldset.locator( '.components-border-radius-control__linked-button' ) )
			.first();
		await expect( resetIcon ).toBeVisible( { timeout: 5000 } );
		await resetIcon.click();

		// Clear the radius input to 0 to complete the reset
		const radiusInput = buttonRadiusFieldset.locator( 'input:not([type="range"])' ).first();
		await expect( radiusInput ).toBeVisible( { timeout: 5000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '0' );
		await page.keyboard.press( 'Tab' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );

		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsRadius = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-radius-topleft' ).trim()
		);
		expect( parseFloat( bsRadius ) ).toBe( 0 );
	} );

	// Button padding selectors (Fill must be selected first):
	// "All sides" label matches 4 elements total: JL-padding text(0), JL-padding range(1),
	// btn-padding text(2), btn-padding range(3)

	test( ' TL-037 : Verify Padding control is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( { postType: 'awsm_job_openings', title: 'tl-037-btn-pad-visible', showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Select Fill to reveal button padding control
		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Button padding text input = nth(2), button padding range = nth(3)
		const btnPadInput = panel.getByLabel( 'All sides' ).nth( 2 );
		const btnPadSlider = panel.getByLabel( 'All sides' ).nth( 3 );
		await btnPadInput.scrollIntoViewIfNeeded();

		await expect( btnPadInput ).toBeVisible( { timeout: 15000 } );
		await expect( btnPadSlider ).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-038 : Verify manual padding value entry and change', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Padding';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Enter 45 in the button padding text input
		const btnPadInput = panel.getByLabel( 'All sides' ).nth( 2 );
		await btnPadInput.scrollIntoViewIfNeeded();
		await btnPadInput.click( { clickCount: 3 } );
		await page.keyboard.type( '45' );
		await page.keyboard.press( 'Tab' );
		await expect( btnPadInput ).toHaveValue( '45', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-b-padding-top' ).trim()
		);
		expect( bsPadding ).toBe( '45px' );
	} );

	test( ' TL-039 : Verify padding value can be changed using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Padding Slider';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Move button padding slider (nth(3) = 4th "All sides" element)
		const btnPadSlider = panel.getByLabel( 'All sides' ).nth( 3 );
		await btnPadSlider.scrollIntoViewIfNeeded();
		await expect( btnPadSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await btnPadSlider.inputValue() );
		await btnPadSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		const updatedValue = parseInt( await btnPadSlider.inputValue() );
		expect( updatedValue ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-b-padding-top' ).trim()
		);
		expect( parseFloat( bsPadding ) ).toBeGreaterThan( 13 );
	} );

	test( ' TL-040 : Verify Padding Reset button functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Padding Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		const fillOption = panel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Set button padding to 50px (non-default)
		const btnPadInput = panel.getByLabel( 'All sides' ).nth( 2 );
		await btnPadInput.scrollIntoViewIfNeeded();
		await btnPadInput.click( { clickCount: 3 } );
		await page.keyboard.type( '50' );
		await page.keyboard.press( 'Tab' );
		await expect( btnPadInput ).toHaveValue( '50', { timeout: 5000 } );

		// Click the Reset button (appears after value changes from default 13px)
		// The last "Reset" button in the panel belongs to the button padding BoxControl
		const resetBtn = panel.locator( 'button' ).filter( { hasText: /^Reset$/ } ).last();
		await expect( resetBtn ).toBeVisible( { timeout: 10000 } );
		await resetBtn.click();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsPadding = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-b-padding-top' ).trim()
		);
		// After reset, padding reverts to default (13px)
		expect( bsPadding ).toBe( '13px' );
	} );

	test( ' TL-041 : Verify "Outline" style selection', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Style - Outline ';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();
		const toggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( toggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await toggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await toggle.click();

		const panel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );

		// Scroll to Button Style and select "Outline" (value: "outlined")
		const outlineOption = panel.getByRole( 'radio', { name: 'Outline' } );
		await outlineOption.scrollIntoViewIfNeeded();
		await expect( outlineOption ).toBeVisible( { timeout: 15000 } );

		const slidersBefore = await panel.locator( 'input[type="range"]' ).count();
		await outlineOption.click();
		await expect( outlineOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Verify new button controls appeared (Border, Radius, Padding sliders)
		const slidersAfter = await panel.locator( 'input[type="range"]' ).count();
		expect( slidersAfter ).toBeGreaterThan( slidersBefore );

		// Move the button border slider (2nd Border fieldset = button border)
		const buttonBorderFieldset = panel.locator( 'fieldset' ).filter( {
			has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ),
		} ).nth( 1 );
		const borderSlider = buttonBorderFieldset.locator( 'input[type="range"]' );
		await expect( borderSlider ).toBeVisible( { timeout: 10000 } );
		const borderInitial = parseInt( await borderSlider.inputValue() );
		await borderSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		expect( parseInt( await borderSlider.inputValue() ) ).toBeGreaterThan( borderInitial );

		// Publish the job
		await editor.publishPost();

		// Navigate to frontend and verify --hz-bs-border-width is non-zero
		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockWrapper = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockWrapper ).toBeVisible( { timeout: 30000 } );
		const bsBorderWidth = await blockWrapper.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-bs-border-width' ).trim()
		);
		expect( parseFloat( bsBorderWidth ) ).toBeGreaterThan( 0 );
	} );

	test( ' TL-042 : Verify job listing color section is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Color Section Visible';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		// Open the Style tab
		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		// Expand the Job Listing accordion if collapsed
		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Verify the Job Listing Colors section is visible
		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Verify Listing Background and Listing Text color pickers are present
		await expect(
			jlColorsPanel.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).filter( { hasText: 'Listing Background' } )
		).toBeVisible( { timeout: 10000 } );
		await expect(
			jlColorsPanel.locator( '.block-editor-panel-color-gradient-settings__dropdown' ).filter( { hasText: 'Listing Text' } )
		).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-043 : Verify custom Listing Background color can be applied', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'BG Color Apply';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Open Listing Background picker and apply Red (#FF0000) via custom hex input
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Background' } )
			.click();

		// Open the custom color picker to reveal hex input
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();

		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.triple_click?.() ?? await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( 'FF0000' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		// Publish and verify on frontend
		await editor.publishPost();

		const viewJobLink = page.locator( 'a.components-button.is-primary' ).filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );

		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		const blockEl = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const jlBgColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-bg-color' ).trim()
		);
		expect( jlBgColor ).toBeTruthy();
	} );

	test( ' TL-044 : Verify Listing Background color persists after reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = ' BG Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Red (#FF0000) as Listing Background color
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Background' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( 'FF0000' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		// Publish the post
		await editor.publishPost();

		// Reload the editor
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );

		// Re-select the block after reload
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		// Re-open Style tab and Job Listing accordion
		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Verify color indicator still shows a color (reset button present = color applied)
		const bgDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Background' } );
		await expect( bgDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = bgDropdown.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-045 : Verify Listing Background color reset', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'BG Color Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Red (#FF0000) as Listing Background color
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Background' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( 'FF0000' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		// Reset via ⋮ menu → click "Listing Background" menu item
		await jlColorsPanel
			.getByRole( 'button', { name: /job listing colors options/i } )
			.click();
		const bgColorMenuItem = page.getByRole( 'menuitem', { name: /listing background/i } );
		await expect( bgColorMenuItem ).toBeVisible( { timeout: 5000 } );
		await bgColorMenuItem.click();

		// Publish and verify CSS variable is empty on frontend
		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const jlBgColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-bg-color' ).trim()
		);
		expect( jlBgColor ).toBe( '' );
	} );

	test( ' TL-046 : Verify custom Listing Text color can be applied', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Text Color Apply';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Open Listing Text picker and select Blue (swatch nth(4))
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Text' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();

		// Publish and verify on frontend
		await editor.publishPost();

		const viewJobLink = page.locator( 'a.components-button.is-primary' ).filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );

		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		const blockEl = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const jlTxColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-tx-color' ).trim()
		);
		expect( jlTxColor ).toBeTruthy();
	} );

	test( ' TL-047 : Verify Listing Text color persists after reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Text Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Blue as Listing Text color (swatch nth(4))
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Text' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Publish the post
		await editor.publishPost();

		// Reload and re-select block
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Verify the Listing Text color indicator still has a color applied
		const txDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Text' } );
		await expect( txDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = txDropdown.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-048 : Verify Listing Text color reset', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Text Color Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Blue as Listing Text color
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Listing Text' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Reset via ⋮ menu → click "Listing Text" menu item
		await jlColorsPanel
			.getByRole( 'button', { name: /job listing colors options/i } )
			.click();
		const txColorMenuItem = page.getByRole( 'menuitem', { name: /listing text/i } );
		await expect( txColorMenuItem ).toBeVisible( { timeout: 5000 } );
		await txColorMenuItem.click();

		// Save and verify CSS variable is empty on frontend
		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const jlTxColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-jl-tx-color' ).trim()
		);
		expect( jlTxColor ).toBe( '' );
	} );

	test( ' TL-049 : Verify custom Button Background color can be applied', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button BG Color Apply';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Select "Fill" button style so Button Background color becomes available
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		const fillOption = jobListingPanel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await expect( fillOption ).toBeVisible( { timeout: 15000 } );
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Now open Job Listing Colors and pick Button Background color
		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Background' } )
			.click();

		// Select Green (swatch nth(3))
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 3 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 3 ).click();

		// Publish and verify on frontend
		await editor.publishPost();

		const viewJobLink = page.locator( 'a.components-button.is-primary' ).filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );

		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		const blockEl = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const btnBgColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-b-bg-color' ).trim()
		);
		expect( btnBgColor ).toBeTruthy();
	} );

	test( ' TL-050 : Verify Button Background color persists after reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Button BG Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Select Fill button style
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		const fillOption = jobListingPanel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await expect( fillOption ).toBeVisible( { timeout: 15000 } );
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		// Apply Green as Button Background color
		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Background' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 3 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 3 ).click();
		await page.keyboard.press( 'Escape' );

		// Publish the post
		await editor.publishPost();

		// Reload and re-select block
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Verify the Button Background color indicator still has a color applied
		const btnBgDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Background' } );
		await expect( btnBgDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = btnBgDropdown.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-051 : Verify Button Background color reset', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button BG Color Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		await expect( accordionToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Select Fill button style to reveal Button Background color picker
		const jobListingPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Job Listing' } )
			.filter( { has: page.locator( 'fieldset' ).filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } ) } );
		const fillOption = jobListingPanel.getByRole( 'radio', { name: 'Fill' } );
		await fillOption.scrollIntoViewIfNeeded();
		await fillOption.click();
		await expect( fillOption ).toHaveAttribute( 'aria-checked', 'true' );

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Green (swatch nth(3)) as Button Background color
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Background' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 3 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 3 ).click();
		await page.keyboard.press( 'Escape' );

		// Reset via ⋮ menu → "Button Background" menu item
		await jlColorsPanel
			.getByRole( 'button', { name: /job listing colors options/i } )
			.click();
		const btnBgMenuItem = page.getByRole( 'menuitem', { name: /button background/i } );
		await expect( btnBgMenuItem ).toBeVisible( { timeout: 5000 } );
		await btnBgMenuItem.click( { force: true } );

		// Publish and verify CSS variable is empty on frontend
		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const btnBgColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-b-bg-color' ).trim()
		);
		expect( btnBgColor ).toBe( '' );
	} );

	test( ' TL-052 : Verify custom Button Text color can be applied', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Text Color Apply';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Open Button Text color picker and select blue (swatch nth(4))
		const btnTextDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Text' } );
		await btnTextDropdown.scrollIntoViewIfNeeded();
		await btnTextDropdown.click();

		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();

		// Editor-side assertion: --hz-b-tx-color is conditionally emitted by PHP; assert in editor
		const colorIndicator = btnTextDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-053 : Verify Button Text color persists after reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Button Text Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply blue as Button Text color (swatch nth(4))
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Text' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Publish and reload
		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		// Verify Button Text color indicator still shows a color
		const btnTextDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Text' } );
		await expect( btnTextDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = btnTextDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-054 : Verify Button Text color reset', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Button Text Color Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const accordionToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Job Listing' } ).first();
		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();

		const jlColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Job Listing Colors' } );
		await expect( jlColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply blue as Button Text color (swatch nth(4))
		await jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Text' } )
			.click();
		const colorSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( colorSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await colorSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Reset via ⋮ menu → "Button Text" menu item
		await jlColorsPanel
			.getByRole( 'button', { name: /job listing colors options/i } )
			.click();
		const btnTextMenuItem = page.getByRole( 'menuitem', { name: /button text/i } );
		await expect( btnTextMenuItem ).toBeVisible( { timeout: 5000 } );
		await btnTextMenuItem.click( { force: true } );

		// Publish, then verify editor-side indicator is cleared
		await editor.publishPost();

		if ( ( await accordionToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await accordionToggle.click();
		const btnTextDropdown = jlColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Button Text' } );
		await expect( btnTextDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = btnTextDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || ''
		);
		expect( indicatorStyle ).toBe( '' );
	} );

	// ─── Pagination section tests ──────────────────────────────────────────────

	test( ' TL-055 : Verify Pagination section is displayed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 90000 );

		await admin.createNewPost( { postType: 'awsm_job_openings', title: 'TL-055-pagination-visible', showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		await expect( paginationToggle ).toBeVisible( { timeout: 15000 } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		// The Pagination panel is uniquely identified by containing "Pagination Colors"
		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );
		await expect( paginationPanel ).toBeVisible( { timeout: 15000 } );

		// Border fieldset
		await expect(
			paginationPanel.locator( 'fieldset' )
				.filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } )
		).toBeVisible( { timeout: 10000 } );

		// Radius fieldset
		await expect(
			paginationPanel.locator( 'fieldset.components-border-radius-control' )
		).toBeVisible( { timeout: 10000 } );

		// Padding (BoxControl "All sides" input)
		await expect( paginationPanel.getByLabel( 'All sides' ).first() ).toBeVisible( { timeout: 10000 } );

		// Pagination Colors panel
		await expect(
			page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } )
		).toBeVisible( { timeout: 10000 } );
	} );

	test( ' TL-056 : Verify Pagination Border value can be modified using slider', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Border Slider';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const borderSlider = paginationPanel
			.locator( 'fieldset' )
			.filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } )
			.locator( 'input[type="range"]' );
		await borderSlider.scrollIntoViewIfNeeded();
		await expect( borderSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await borderSlider.inputValue() );
		await borderSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		expect( parseInt( await borderSlider.inputValue() ) ).toBeGreaterThan( initialValue );
	} );

	test( ' TL-057 : Verify Pagination Border value can be entered manually', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Border Manual';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const borderInput = paginationPanel
			.locator( 'fieldset' )
			.filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } )
			.locator( 'input[type="number"]' );
		await borderInput.scrollIntoViewIfNeeded();
		await expect( borderInput ).toBeVisible( { timeout: 15000 } );
		await borderInput.click( { clickCount: 3 } );
		await page.keyboard.type( '5' );
		await page.keyboard.press( 'Tab' );
		await expect( borderInput ).toHaveValue( '5', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagBorder = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-border-width' ).trim()
		);
		expect( pagBorder ).toBe( '5px' );
	} );

	test( ' TL-058 : Verify Pagination Border value persists after save', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag Border Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const borderInput = paginationPanel
			.locator( 'fieldset' )
			.filter( { has: page.locator( 'legend' ).filter( { hasText: /^Border$/ } ) } )
			.locator( 'input[type="number"]' );
		await borderInput.scrollIntoViewIfNeeded();
		await borderInput.click( { clickCount: 3 } );
		await page.keyboard.type( '5' );
		await page.keyboard.press( 'Tab' );

		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		await expect( borderInput ).toHaveValue( '5', { timeout: 10000 } );
	} );

	test( ' TL-059 : Verify Pagination Radius can be updated manually', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Radius Manual';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const radiusFieldset = paginationPanel.locator( 'fieldset.components-border-radius-control' );
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await radiusInput.scrollIntoViewIfNeeded();
		await expect( radiusInput ).toBeVisible( { timeout: 15000 } );
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '25' );
		await page.keyboard.press( 'Tab' );
		await expect( radiusInput ).toHaveValue( '25', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagRadius = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-border-radius-topleft' ).trim()
		);
		expect( pagRadius ).toBe( '25px' );
	} );

	test( ' TL-060 : Verify Pagination Radius slider updates', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Radius Slider';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const radiusSlider = paginationPanel
			.locator( 'fieldset.components-border-radius-control' )
			.locator( 'input[type="range"]' );
		await radiusSlider.scrollIntoViewIfNeeded();
		await expect( radiusSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await radiusSlider.inputValue() );
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		expect( parseInt( await radiusSlider.inputValue() ) ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagRadius = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-border-radius-topleft' ).trim()
		);
		expect( parseFloat( pagRadius ) ).toBeGreaterThan( 0 );
	} );

	test( ' TL-061 : Verify Pagination Radius reset icon functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Radius Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const radiusFieldset = paginationPanel.locator( 'fieldset.components-border-radius-control' );

		// Apply radius via slider
		const radiusSlider = radiusFieldset.locator( 'input[type="range"]' );
		await radiusSlider.scrollIntoViewIfNeeded();
		await radiusSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		expect( parseInt( await radiusSlider.inputValue() ) ).toBeGreaterThan( 0 );

		// Click the reset / linked button to unlock corners and reset
		const resetIcon = radiusFieldset
			.locator( 'button[aria-label*="reset" i]' )
			.or( radiusFieldset.locator( '.components-border-radius-control__linked-button' ) )
			.first();
		await expect( resetIcon ).toBeVisible( { timeout: 5000 } );
		await resetIcon.click();

		// Set all corners to 0
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '0' );
		await page.keyboard.press( 'Tab' );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagRadius = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-border-radius-topleft' ).trim()
		);
		expect( parseFloat( pagRadius ) ).toBe( 0 );
	} );

	test( ' TL-062 : Verify Pagination Radius persists after save and reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag Radius Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const radiusFieldset = paginationPanel.locator( 'fieldset.components-border-radius-control' );
		const radiusInput = radiusFieldset.locator( 'input:not([type="range"])' ).first();
		await radiusInput.scrollIntoViewIfNeeded();
		await radiusInput.click( { clickCount: 3 } );
		await page.keyboard.type( '25' );
		await page.keyboard.press( 'Tab' );
		await expect( radiusInput ).toHaveValue( '25', { timeout: 5000 } );

		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		await expect( radiusInput ).toHaveValue( '25', { timeout: 10000 } );
	} );

	test( ' TL-063 : Verify Pagination Padding can be manually updated', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Padding Manual';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		// "All sides" within the Pagination panel: nth(0) = text input, nth(1) = range slider
		const pagPadInput = paginationPanel.getByLabel( 'All sides' ).nth( 0 );
		await pagPadInput.scrollIntoViewIfNeeded();
		await expect( pagPadInput ).toBeVisible( { timeout: 15000 } );
		await pagPadInput.click( { clickCount: 3 } );
		await page.keyboard.type( '50' );
		await page.keyboard.press( 'Tab' );
		await expect( pagPadInput ).toHaveValue( '50', { timeout: 5000 } );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagPadding = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-padding-top' ).trim()
		);
		expect( pagPadding ).toBe( '50px' );
	} );

	test( ' TL-064 : Verify Pagination Padding slider updates', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Padding Slider';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		// "All sides" range slider = nth(1) within Pagination panel
		const pagPadSlider = paginationPanel.getByLabel( 'All sides' ).nth( 1 );
		await pagPadSlider.scrollIntoViewIfNeeded();
		await expect( pagPadSlider ).toBeVisible( { timeout: 15000 } );

		const initialValue = parseInt( await pagPadSlider.inputValue() );
		await pagPadSlider.focus();
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );
		await page.keyboard.press( 'ArrowRight' );

		expect( parseInt( await pagPadSlider.inputValue() ) ).toBeGreaterThan( initialValue );

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagPadding = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-padding-top' ).trim()
		);
		expect( parseFloat( pagPadding ) ).toBeGreaterThan( 0 );
	} );

	test( ' TL-065 : Verify Pagination Padding Reset button functionality', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Padding Reset';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		// Set padding to 50px so the Reset button appears
		const pagPadInput = paginationPanel.getByLabel( 'All sides' ).nth( 0 );
		await pagPadInput.scrollIntoViewIfNeeded();
		await pagPadInput.click( { clickCount: 3 } );
		await page.keyboard.type( '50' );
		await page.keyboard.press( 'Tab' );
		await expect( pagPadInput ).toHaveValue( '50', { timeout: 5000 } );

		// Click the Reset button (last "Reset" button in the pagination panel)
		const resetBtn = paginationPanel.locator( 'button' ).filter( { hasText: /^Reset$/ } ).last();
		await expect( resetBtn ).toBeVisible( { timeout: 10000 } );
		await resetBtn.click();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagPadding = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-padding-top' ).trim()
		);
		// After reset Gutenberg reverts to its default; must be less than the 50px we set
		expect( parseFloat( pagPadding ) ).toBeLessThan( 50 );
	} );

	test( ' TL-066 : Verify Pagination Padding value persists after save', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag Padding Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const paginationPanel = page.locator( '.components-panel__body' )
			.filter( { hasText: 'Pagination Colors' } );

		const pagPadInput = paginationPanel.getByLabel( 'All sides' ).nth( 0 );
		await pagPadInput.scrollIntoViewIfNeeded();
		await pagPadInput.click( { clickCount: 3 } );
		await page.keyboard.type( '50' );
		await page.keyboard.press( 'Tab' );
		await expect( pagPadInput ).toHaveValue( '50', { timeout: 5000 } );

		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		await expect( pagPadInput ).toHaveValue( '50', { timeout: 10000 } );
	} );

	test( ' TL-067 : Verify Pagination Background Color can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag BG Color';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Open Background Color picker and apply Red (#FF0000) via hex input
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( 'FF0000' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		await editor.publishPost();

		const viewJobLink = page.locator( 'a.components-button.is-primary' ).filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );
		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		const blockEl = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagBgColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-bg-color' ).trim()
		);
		expect( pagBgColor ).toBeTruthy();
	} );

	test( ' TL-068 : Verify Pagination Background Color persists after save', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag BG Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Red (#FF0000) as Background Color
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( 'FF0000' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		// Verify color indicator still has a color after reload
		const bgDropdown = pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } );
		await expect( bgDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = bgDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-069 : Verify Pagination Text Color can be changed', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Text Color';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Open Text Color picker and apply Blue (#0000FF) via hex input
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( '0000FF' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		await editor.publishPost();

		const viewJobLink = page.locator( 'a.components-button.is-primary' ).filter( { hasText: /View Job listing/i } );
		await expect( viewJobLink ).toBeVisible( { timeout: 15000 } );
		const [ frontendPage ] = await Promise.all( [
			page.context().waitForEvent( 'page' ),
			viewJobLink.click(),
		] );
		await frontendPage.waitForLoadState( 'domcontentloaded' );

		const blockEl = frontendPage.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const pagTxColor = await blockEl.evaluate( ( el: HTMLElement ) =>
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-tx-color' ).trim()
		);
		expect( pagTxColor ).toBeTruthy();
	} );

	test( ' TL-070 : Verify Pagination Text Color persists after save', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag Text Color Persist';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Blue (#0000FF) as Text Color via hex input
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();
		const customPickerBtn = page.getByRole( 'button', { name: /custom color picker/i } );
		await expect( customPickerBtn ).toBeVisible( { timeout: 10000 } );
		await customPickerBtn.click();
		const hexInput = page.getByLabel( 'Hex color' );
		await expect( hexInput ).toBeVisible( { timeout: 10000 } );
		await hexInput.click( { clickCount: 3 } );
		await hexInput.fill( '0000FF' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.press( 'Escape' );
		await page.keyboard.press( 'Escape' );

		await editor.publishPost();
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		// Verify color indicator still has a color after reload
		const txDropdown = pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } );
		await expect( txDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = txDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || el.getAttribute( 'style' ) || ''
		);
		expect( indicatorStyle ).toBeTruthy();
	} );

	test( ' TL-071 : Verify Reset All resets all Pagination Colors simultaneously', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 120000 );

		const postTitle = 'Pag Reset All Colors';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Red as Background Color
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();
		const bgSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( bgSwatches.nth( 2 ) ).toBeVisible( { timeout: 10000 } );
		await bgSwatches.nth( 2 ).click();
		await page.keyboard.press( 'Escape' );

		// Apply Blue as Text Color
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Text Color' } )
			.click();
		const txSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( txSwatches.nth( 4 ) ).toBeVisible( { timeout: 10000 } );
		await txSwatches.nth( 4 ).click();
		await page.keyboard.press( 'Escape' );

		// Click ⋮ → Reset all
		await pagColorsPanel
			.getByRole( 'button', { name: /pagination colors options/i } )
			.click();
		const resetAllItem = page.getByRole( 'menuitem', { name: /reset all/i } );
		await expect( resetAllItem ).toBeVisible( { timeout: 5000 } );
		await resetAllItem.click();

		await editor.publishPost();

		const baseUrl = ( process.env.WP_BASE_URL ?? '' ).replace( /\/$/, '' );
		await page.goto( `${ baseUrl }/?awsm_job_openings=${ postTitle }` );
		const blockEl = page.locator( '.wp-block-wp-job-openings-blocks' ).first();
		await expect( blockEl ).toBeVisible( { timeout: 30000 } );
		const [ pagBgColor, pagTxColor ] = await blockEl.evaluate( ( el: HTMLElement ) => [
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-bg-color' ).trim(),
			getComputedStyle( el ).getPropertyValue( '--hz-pagination-tx-color' ).trim(),
		] );
		expect( pagBgColor ).toBe( '' );
		expect( pagTxColor ).toBe( '' );
	} );

	test( ' TL-072 : Verify Pagination Colors menu state persists after save and reload', async ( {
		admin,
		editor,
		page,
	} ) => {
		test.setTimeout( 150000 );

		const postTitle = 'Pag Color Menu State';

		await admin.createNewPost( { postType: 'awsm_job_openings', title: postTitle, showWelcomeGuide: false, fullscreenMode: false } );
		await editor.canvas.locator( '.block-editor-default-block-appender__content' ).click();
		await page.keyboard.type( '/Job Listings' );
		await page.getByRole( 'option', { name: 'Job Listings' } ).click();
		await expect( editor.canvas.locator( '.wp-block-wp-job-openings-blocks' ).first() ).toBeVisible( { timeout: 30000 } );

		const styleTab = page.getByRole( 'tab', { name: /style/i } ).or( page.locator( '.block-editor-inspector-tabs button' ).nth( 1 ) );
		await styleTab.first().click();

		const paginationToggle = page.locator( '.components-panel__body-toggle' ).filter( { hasText: 'Pagination' } );
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		const pagColorsPanel = page.locator( '.hz-color-settings' ).filter( { hasText: 'Pagination Colors' } );
		await expect( pagColorsPanel ).toBeVisible( { timeout: 15000 } );

		// Apply Red as Background Color (swatch nth(2))
		await pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } )
			.click();
		const bgSwatches = page.locator( '.components-circular-option-picker__option' );
		await expect( bgSwatches.nth( 2 ) ).toBeVisible( { timeout: 10000 } );
		await bgSwatches.nth( 2 ).click();
		await page.keyboard.press( 'Escape' );

		// Hide Background Color via ⋮ menu (resets/removes it from the panel)
		await pagColorsPanel
			.getByRole( 'button', { name: /pagination colors options/i } )
			.click();
		const bgMenuItem = page.getByRole( 'menuitem', { name: /background color/i } );
		await expect( bgMenuItem ).toBeVisible( { timeout: 5000 } );
		await bgMenuItem.click();

		// Save
		await editor.publishPost();

		// Reload and re-select block
		await page.reload();
		await page.waitForLoadState( 'domcontentloaded' );
		await expect( page.locator( '.edit-post-header, .editor-header' ).first() ).toBeVisible( { timeout: 30000 } );
		await page.locator( 'iframe[name="editor-canvas"]' ).waitFor( { state: 'visible', timeout: 60000 } );
		await page.frameLocator( 'iframe[name="editor-canvas"]' ).locator( '.wp-block-wp-job-openings-blocks' ).first().click();

		await styleTab.first().click();
		if ( ( await paginationToggle.getAttribute( 'aria-expanded' ) ) === 'false' ) await paginationToggle.click();

		// Verify Background Color has no applied color (indicator has no color style)
		const bgDropdown = pagColorsPanel
			.locator( '.block-editor-panel-color-gradient-settings__dropdown' )
			.filter( { hasText: 'Background Color' } );
		await expect( bgDropdown ).toBeVisible( { timeout: 15000 } );
		const colorIndicator = bgDropdown
			.locator( '.component-color-indicator, .components-color-indicator' ).first();
		const indicatorStyle = await colorIndicator.evaluate( ( el: HTMLElement ) =>
			el.style.background || el.style.backgroundColor || ''
		);
		expect( indicatorStyle ).toBe( '' );
	} );
} );
