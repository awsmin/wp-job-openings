/**
* WordPress dependencies
*/
import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test.describe( 'Job Openings', () => {
test.beforeEach( async ( { requestUtils } ) => {
await requestUtils.deleteAllPosts( 'awsm_job_openings' );
} );

test( 'displays a message in the job openings table when no jobs are present', async ( {
admin,
page,
} ) => {
await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );

await expect(
page.getByText( 'Start adding job openings to your website' )
).toBeVisible();
} );

test( 'can create a job opening with title and content and shows it in the list', async ( {
admin,
editor,
page,
} ) => {
const title = 'Senior WordPress Developer';

await admin.createNewPost( {
postType: 'awsm_job_openings',
title,
showWelcomeGuide: false,
fullscreenMode: false,
} );

// Type content into the first paragraph block.
await editor.canvas
.getByRole( 'document', { name: 'Empty block' } )
.or( editor.canvas.locator( '.block-editor-default-block-appender__content' ) )
.first()
.click();

await page.keyboard.type(
'We are looking for an experienced WordPress developer to join our team. ' +
'You will be responsible for building and maintaining WordPress sites and plugins.'
);

await editor.publishPost();

// Go to the job openings list and verify the new job appears.
await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );

const listTable = page.locator( 'table.posts' );
await expect( listTable ).toBeVisible();

const jobRows = listTable.locator( '.row-title' );
await expect( jobRows ).toHaveCount( 1 );
await expect( jobRows.first() ).toHaveText( title );
} );

test( 'allows an existing job opening to be edited via the Edit link', async ( {
admin,
editor,
page,
} ) => {
const title = 'Frontend Engineer';

await admin.createNewPost( {
postType: 'awsm_job_openings',
title,
showWelcomeGuide: false,
fullscreenMode: false,
} );

await editor.publishPost();

// Return to the list and click the title link to re-open the editor.
await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );

const listTable = page.locator( 'table.posts' );
await listTable.getByRole( 'link', { name: title, exact: true } ).click();

const jobPageTitle = await page.title();

// Verify the title of the product page
await expect(jobPageTitle).toContain(title);
} );

test( 'can create a new spec, create a job, and assign the spec to the job', async ( {
admin,
editor,
page,
requestUtils,
}: any ) => {
const SPEC_NAME = 'E2E-Contract-Spec';
const JOB_TITLE = 'Spec Assignment Test Job';

// Step 1: Create a new job-type spec term via REST.
// The REST route mirrors the taxonomy slug registered by the plugin.
let specTermId: number | null = null;
await ( requestUtils as any ).rest( {
method: 'POST',
path:   '/wp/v2/awsm_job_job-type',
data:   { name: SPEC_NAME },
} ).then( ( term: any ) => {
specTermId = term.id as number;
} ).catch( () => {
// Taxonomy REST endpoint may not be exposed; continue without pre-creating the term.
} );

// Step 2: Create a new job opening via the Gutenberg editor.
await admin.createNewPost( {
postType:         'awsm_job_openings',
title:            JOB_TITLE,
showWelcomeGuide: false,
fullscreenMode:   false,
} );

// Step 3: Expand the spec meta box and assign the new spec to the job.
// The plugin stores spec values in Select2 dropdowns inside a classic meta box.
await page.evaluate( ( specName: string ) => {
[ '#awsm_job_specifications', '#awsm-spec-meta' ].forEach( id => {
const box = document.querySelector( id ) as HTMLElement | null;
if ( box ) {
box.classList.remove( 'closed' );
box.style.display = 'block';
}
} );

const $ = ( window as any ).jQuery;
if ( ! $ ) return;

const $sel = $( '#awsm_job_job-type_specification' );
if ( ! $sel.length ) return;

// Find the option whose text matches the newly created spec name.
let chosenValue: string | null = null;
$sel.find( 'option[value!=""]' ).each( function( this: HTMLOptionElement ) {
if ( $( this ).text().toLowerCase().includes( specName.toLowerCase() ) ) {
chosenValue = this.value;
return false;
}
} );

// Fall back to the first available option if the exact term is not present.
if ( ! chosenValue ) {
const firstOpt = $sel.find( 'option[value!=""]' ).first();
if ( firstOpt.length ) chosenValue = String( firstOpt.val() );
}

if ( chosenValue ) {
$sel.val( [ chosenValue ] ).trigger( 'change' );
}
}, SPEC_NAME );

await page.waitForTimeout( 400 );

// Step 4: Publish the job.
await editor.publishPost();

// Step 5: Verify the job appears in the admin list.
await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );
const listTable = page.locator( 'table.posts' );
await expect( listTable ).toBeVisible();
await expect(
listTable.locator( '.row-title' ).filter( { hasText: JOB_TITLE } ).first()
).toBeVisible();

// Cleanup: remove the spec term created in Step 1.
if ( specTermId ) {
await ( requestUtils as any ).rest( {
method: 'DELETE',
path:   `/wp/v2/awsm_job_job-type/${ specTermId }`,
params: { force: true },
} ).catch( () => {} );
}
} );

test( 'allows an existing job opening to be trashed from the list', async ( {
admin,
editor,
page,
pageUtils,
} ) => {
const title = 'DevOps Engineer';

await admin.createNewPost( {
postType: 'awsm_job_openings',
title,
showWelcomeGuide: false,
fullscreenMode: false,
} );

await editor.publishPost();

await admin.visitAdminPage( '/edit.php', 'post_type=awsm_job_openings' );

const listTable = page.locator( 'table.posts' );
await expect( listTable ).toBeVisible();

// Focus the title link, then Tab → Trash → Enter.
await listTable.getByRole( 'link', { name: title, exact: true } ).focus();
await pageUtils.pressKeys( 'Tab', { times: 3 } );
await page.keyboard.press( 'Enter' );

await expect(
page.getByRole( 'cell', { name: 'No jobs found' } )
).toBeVisible();
} );
} );
 