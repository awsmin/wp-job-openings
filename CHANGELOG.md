## Changelog

### V 4.3.4 – 2026-12-30
* Security: Application files (resumes) can no longer be read by visitors through the REST API media endpoint, including resumes left over from applications deleted before 4.2.2. Users who can manage applications still have access, and other media is unaffected.
* Security: Private jobs no longer become publicly readable after their expiry date. The hourly expiry check now leaves private jobs private.
* Security: Logged-in applicants can no longer edit or delete the files of their own applications.
* Security: Authors now see only the applications to their own jobs in the Applications list, its counts and the Overview page's Recent Applications.
* Fixed: The Form Style setting showed "Plugin Based" as selected on sites where it had never been saved, while the application form used the theme style. The setting now matches the front end. New installations use "Plugin Based" by default.
* Fixed: The Job Listings block with sidebar filters now follows the Form Style setting instead of always using the plugin style.
* Fixed: The Jobs page, shortcode and block no longer crash when a listing filter, search or sort value in the URL is an array.
* Improved: Unread applications are no longer counted on every request.
* Minor bug fixes and code improvements.

### V 4.3.3 – 2026-12-16
* Security: Fixed a shortcode injection issue in the job listing block search, where a crafted search query could execute registered shortcodes.
* Minor bug fixes and code improvements.

### V 4.3.2 – 2026-12-07
* Security: Restricted resume and file download links to application attachments only. Thanks to Nathan Cross (CyberBadger) for reporting.
* Security: Fixed logged-in applicants being able to manage their own applications from the dashboard. Thanks to Nathan Cross (CyberBadger) for reporting.
* Minor bug fixes and code improvements.

### V 4.3.1 – 2026-11-27
* Improved: Removed unnecessary database queries that ran on every front-end and admin page load to save the job specification tag order. The order is now saved only when specifications are saved.
* Minor bug fixes and code improvements.

### V 4.3.0 – 2026-11-18
* Added: Job Schema settings tab with an option to enable or disable the JobPosting structured data.
* Added: Test Email option in Notifications > Customize.
* Improved: Redesigned notification email template and daily email digest. The background color option has been removed.
* Improved: Reduced database queries from applications analytics data on admin pages.
* Minor bug fixes and code improvements.

### V 4.2.2 – 2026-11-11
* Security: Fixed mail template tags (such as {hr-email}) entered in application form fields being expanded in notification emails and the daily email digest. Thanks to Nathan Cross (CyberBadger) for reporting.
* Security: Fixed resume attachments becoming viewable through the REST API after an application was deleted outside the admin dashboard (for example, by WP-Cron when emptying the trash, WP-CLI, or another plugin). Thanks to Nathan Cross (CyberBadger) for reporting.

### V 4.2.1 – 2026-11-03
* Security: Restricted access to resume attachments so that only users who can manage the application can view them through the REST API (media endpoint) and oEmbed. Thanks to Nathan Cross (CyberBadger) for reporting.
* Security: Fixed the “Secure uploaded files” setting not being applied when it was saved for the first time. Thanks to Nathan Cross (CyberBadger) for reporting.
* Fixed: An invalid or expired security token on the application form left the submit button disabled with no error message.

### V 4.2.0 – 2026-10-26
* Added: Plural Label and Field Type (Tag Input, Single Select, Multi Select) options for Job Specifications.
* Improved: Job listing Expiry column now shows the expiry time along with the date.
* Minor bug fixes and code improvements.

### V 4.1.1 – 2026-10-13
* Security: Fixed a stored cross-site scripting (XSS) issue where the applied job title saved with an application could be shown unescaped on the application screen after the job was deleted.

### V 4.1.0 – 2026-09-21
* Fixed: Restrict "HireZoot - Overview" dashboard widget to admins and HR

### V 4.0.5 – 2026-08-28
* Fixed: Job Status and Job Expiry metaboxes disappearing on the job edit screen when Classic Editor's "Allow users to switch editors" setting is enabled.
* Minor bug fixes and code improvements.

### V 4.0.4 – 2026-08-05
* Fixed: Responsive layout issues on the admin settings pages.
* Improved: Replaced the classic Job Expiry metabox with a Gutenberg sidebar panel using WordPress core's native DateTimePicker; expiry meta now saves via the REST API.
* Improved: Job Expiry date/time no longer preselects a value — the user must actively pick one.
* Improved: Reordered block editor sidebar panels — Job Status, Job Expiry, then Pro Pack panels.
* Added: New Elementor widget for displaying job listings.
* Added: Pro feature flag for the settings page Pro tabs.
* Minor bug fixes and code improvements.

### V 4.0.3 – 2026-07-14
* Fixed: Block — job specification/filter dropdowns no longer disappear when a spec's terms have no currently-matching jobs (e.g. all excluded or expired).
* Fixed: Block — pagination no longer fires duplicate/overlapping requests on rapid double-clicks (Classic and Modern styles).
* Fixed: Block — the "No jobs to show" message now displays correctly when no listings match the current filters.
* Improved: Block — filter initialization for the default Jobs page and newly inserted blocks is now consistent, so job specifications added after plugin activation are no longer silently excluded from one side (editor vs. frontend) but not the other.
* Minor: Block — inspector label wording updated ("Search & Filters").
* Minor bug fixes and code improvements.

### V 4.0.2 – 2026-06-25
* Added: Clear Filters button in the application listing.
* Added: Order By option for job specifications.
* Added: Job Specifications ordering option in the block settings.
* Improved: SVG support option for Featured Images in the block.
* Minor bug fixes and code improvements.

### V 4.0.1 – 2026-05-26 
* Added: Block - "More Details" button text editing option in block inspector.
* Added: Block - Three button styles (None, Fill, Outline) for the "More Details" button.
* Added: Block - Search enabled by default.
* Added: Block - Pro badge locking for Stack layout, Multiple select filter, and Filtered list features.
* Improved: Block - Set block as default when the plugin is installed.
* Improved: Block - Padding controls for Classic and Modern pagination styles.
* Update: Default job listing layout changed from shortcode to block on the Job Listing page.
* Update: Added new application status badge in the Overview page recent application listing.

### V 4.0.0 - 2026-05-06
* Added: Block - Multi-select filters for job listings.
* Added: Block - Sidebar filter placement and stack layout option.
* Added: Block - Job sorting (Order By) support.
* Added: Block - Job spec icons with enable/disable option.
* Added: Block - Style tab with styling controls (colors, borders, padding, radius, buttons, background).
* Added: Block - Nonce-based CSRF protection for block filter and load-more AJAX requests.
* Added: Quick edit option for jobs.
* Added: Filter applications by date range.
* Added: Unread applications count display.
* Added: Overview page add-on widget.
* Added: Resume preview and CC field for applicant notifications.
* Improved: Admin UI and application management experience.
* Improved: Restore applications from trash to previous status.
* Improved: Highlight applications in admin lists.
* Improved: Reordering of specs from settings.
* Improved: Overview page analytics filter default selection.
* Fixed: Trashed applications count not updating.
* Updated: Default settings for layout, listings per page, and job search (new installations only).

### V 3.6.0 - 2026-02-09
* Added: New CAPTCHA options, reCAPTCHA v2 (Invisible), hCaptcha, and Cloudflare Turnstile.
* Minor bug fixes and code improvements.

### V 3.5.4 - 2025-07-02
* Security fixes and code improvements.

### V 3.5.3 - 2025-06-10
* Improved: Removed `load_plugin_textdomain()` usage for compatibility with WordPress 6.8+ just-in-time translation loading.
* Minor bug fixes and code improvements.

### V 3.5.2 - 2025-04-25
* Security fixes and code improvements.

### V 3.5.1 - 2025-04-23
* Fixed: Corrected load_plugin_textdomain() for compatibility with WP 6.8+.
* Minor bug fixes and code improvements.

### V 3.5.0 - 2024-11-07
* Added: Job listing block.
* Fixed: Translation issue in email digest.
* Minor bug fixes and code improvements.

### V 3.4.7 - 2024-09-24
* Fixed: Recaptcha won't reset after submitting the application form.
* Minor bug fixes and code improvements.

### V 3.4.6 - 2024-04-02
* Fixed: Author email template tag is not working properly in job expiry notification.
* Minor bug fixes and code improvements.

### V 3.4.5 - 2024-03-21
* Improved: Change notification from email to WordPress default email.
* Minor bug fixes and code improvements.

### V 3.4.4 - 2024-02-05
* Fixed: Structure breaks when job listing shortcode in job detail page.
* Minor bug fixes and code improvements.

### V 3.4.3 - 2023-09-15
* Fixed: Medium severity vulnerability (Sensitive Data Exposure via Directory Listing).

### V 3.4.2 - 2023-08-22
* Minor bug fixes and code improvements.

### V 3.4 - 2023-07-31
* Added: Job expiry notification.
* Fixed: Responsive toggle issue.
* Fixed: Unable to delete expired jobs on the job edit page.
* Improved: Expired post states added in admin listings.
* Minor bug fixes and code improvements.

### V 3.4.1 - 2023-08-01
* Bug fixes

### V 3.3.3 - 2022-11-02
* Fixed: Failed to open directory issue in Add-ons screen.
* Improved: Notifications template tags.
* Dev: Hooks for dashboard and overview data customization.
* Minor bug fixes and code improvements.

### V 3.3.2 - 2022-10-19
* Fixed: Job specifications settings issue when options with similar words are entered.
* Fixed: HTML content issue in notification mails for some installations.
* Improved: Mail notification template. Logo in mail notification with the link to the site homepage.

### V 3.3.1 - 2022-07-06
* Fixed: Uploading issue with documents exported with Google.
* Fixed: Accessibility issue in job listing filters.
* Fixed: Deprecation notice with function wp_no_robots.
* Improved: Settings error handling.
* Dev: Added functions for better debugging.
* Minor bug fixes and code improvements.

### V 3.3.0 - 2022-04-25
* Added: HTML editor support for notifications.
* Added: Author info in the admin job listing table.
* Fixed: HTML structure issue in the notification mail.
* Improved: Notifications mail handling.
* Improved: Multilingual support for job specifications.
* Dev: Hooks for specifications customization.
* Code improvements.

### V 3.2.1 - 2022-02-02
* Fixed: Search field style issues in job listing.
* Fixed: Responsive style issues with job filters.

### V 3.2.0 - 2022-01-31
* WordPress 5.9 compatibility fixes.
* Added: Akismet Anti-Spam Protection.
* Fixed: Application form issue with in-app browsers.
* Improved: Job listing filters UI.
* Other minor bug fixes and style improvements.

### V 3.1.0 - 2021-12-22
* Added: Option to enable plugin-based form styles (Settings > Form > General > Form Style). Job listing and detail page templates need to be updated if overridden in the theme.
* Fixed: Warnings in job archive pages.
* Fixed: Notifications translations not working with Polylang plugin.
* Dev: Hook to customize the wrapping element class for the job listing and detail page.
* Code improvements.

### V 3.0.0 - 2021-12-03
* Admin UI improvements.
* Job listing UI improvements. The template file needs to be updated if overridden in the theme.
* Added: Overview page with support for Applications Analytics widget, Get Started widget, Recent Applications widget, Open Positions widget, and Your Listings widget.
* Added: Multiple pagination support - Classic or Modern.
* Fixed: 'Add New' button for applications being displayed for Multisite network.
* Fixed: Issue in removing duplicate job specification options.
* Fixed: Email digest from address is not the same as the mail address for admin notification.
* Improved: Admin dashboard widget.
* Improved: Job Specifications settings.
* Improved: HR user capabilities.
* Dev: Deprecated job listing hooks.
* Dev: Deprecated recent jobs widget hooks.
* Dev: Hook to override the allowed HTML for the form.
* Dev: Hook to customize expired job content.
* Code improvements.
* Other minor bug fixes.

### V 2.3.1 – 2021-10-28
* Fixed: Media missing from library in WordPress.com when 'Secure uploaded files' option is enabled.
* Fixed: Accessibility issues in job filters. #28
* Fixed: GDPR text issue in Polylang when accents are used.

### V 2.3.0 – 2021-09-16
* Added: Timezone setting for job expiration.
* Added: Setting to remove custom permalink front base.
* Fixed: Slash issue in the mail with special characters.
* Improved: Updated jQuery Validation Plugin to version 1.19.3.
* Dev: Added new filter hooks to control the plugin-generated UI and content.
* Dev: Improved Form Handling Hooks.
* Dev: Deprecated 'awsm_specification_content' filter hook in favor of 'awsm_job_specs_content'.
* Code improvements.
* Other minor bug fixes.

### V 2.2.0 – 2021-06-09
* Added: Notification Mail Template Customizer (Settings > Notifications > Customize). Template files need to be updated if overridden in the theme.
* Fixed: Pre validation for file field not working.
* Fixed: Cover letter formatting issue in the notification mail content.
* Fixed: Accents don't work in the Specification fields.
* Improved: Form Handling. Template files need to be updated if overridden in the theme.
* Improved: Notification HTML Mail Template.
* Dev: New Hooks for Handling Job Filters.
* Dev: Improved Form Handling Hooks.
* Dev: Added JS Events to handle Form Submission, Filters, and Load More.
* Other minor bug fixes and style improvements.

### V 2.1.1 – 2021-04-21
* Fixed: Issue with WooCommerce Plugin that prevents the users with HR Role from accessing the backend.
* Fixed: 'Secure uploaded files' option doesn't work in 'Media Library' for some installations.
* Fixed: Job Filters not working for some installations.
* Improved: Redirect users with HR Role to job page instead of profile page after login.
* Improved: WPML compatibility for Settings.
* Other minor bug fixes and style improvements.

### V 2.1.0 – 2020-12-08
* WordPress 5.6 compatibility fixes.
* Added: Featured image support for Job Openings and in the job listing and an option to enable the support. Template files need to be updated if overridden in theme.
* Added: Excerpt, Author, and Custom fields support for Job Openings.
* Added: Force expiry option in the submit meta box.
* Added: Option to disable the archive page for Job Openings.
* Improved: Date and Time formatting.
* Code improvements and minor bug fixes.

### V 2.0.0 - 2020-05-01
* Admin UI improvements.
* Added: New Onboarding interface.
* Added: Job Overview dashboard widget.
* Added: Custom Admin navigation.
* Added: HTML Template support for notification mails.
* Added: Daily email digest if there are new applications.
* Added: Drag and Drop sorting for Job Specifications.
* Added: Functionality to clear searched value.
* Added: 'Actions' meta box in application edit screen.
* Added: Next and Previous navigation in application edit screen.
* Added: Reply-To support in Admin notification mail.
* Fixed: An issue that prevents user from adding numeric values for job specification in job edit screen.
* Fixed: Job detail page returning empty content in some themes.
* Fixed: Specification terms not removing from settings if it contains some special characters.
* Dev: New hooks for customizing the form fields.
* Dev: New hook for customizing the terms display in job specification filters.
* Other minor fixes and code improvements.

### V 1.6.2 - 2020-01-29
* Bug fixes and improvements.

### V 1.6.1 - 2020-01-14
* Fixed: Job search results showing invalid listings when 'Load more' button is clicked.
* Fixed: An issue that prevents user from closing the job specification dropdown.
* Fixed: Job specification based translations not working in WPML.
* Other minor fixes and improvements.

### V 1.6.0 - 2019-12-31
* Added: Jobs Search
* Added: Option to hide and restrict files uploaded through application form.
* Added: Ability to add 'From' mail address for Admin notifications in settings.
* Added: WPML Support.
* Improved: Job archive page title.
* Dev: Added hooks for customizing the meta box content.
* Dev: Added hooks for customizing shortcode attributes and content.
* Code improvements and minor bug fixes.

### V 1.5.1 - 2019-11-08
* Fixed: Job application-related attachments security issue in some installations.
* Fixed: Unable to dismiss the admin notices.

### V 1.5.0 - 2019-10-26
* Added: Ability to add 'From' and 'Reply-To' mail addresses for Applicant notifications in settings.
* Fixed: Select2 library compatibility issues with other plugins.
* Fixed: Application submission issue in Internet Explorer.
* Fixed: Upload file extensions empty state issue in settings.

### V 1.4.2 - 2019-08-08
* Minor bug fixes.

### V 1.4.1 - 2019-07-02
* Minor bug fixes and style improvements.

### V 1.4.0 - 2019-06-12
* Added: Recent Jobs Widget.
* Added: Application ID template tag support for Application Notifications.
* Fixed: Job application notification mail delivery issues.
* Fixed: Job expiry datepicker button styling issues.
* Fixed: Required fields in sub tabs preventing settings form submission.
* Improved: Settings page functionality.
* Improved: Job application form validation styles.
* Improved: Add-ons listing page.
* Code improvements and other bug fixes.
* Dev: New hooks for customizing the registered post type arguments.
* Dev: New hook for customizing the arguments for the jobs query.
* Dev: New hooks for managing job application notification mails.

### V 1.3.0 - 2019-03-04
* Added: Shortcode attributes - `filters`, `listings`, and `loadmore` for `[awsmjobs]` shortcode. Template files need to be updated if overridden in theme.
* Added: Job/Application updated messages.
* Added: Shareable filters. Now, you can share the link to display filtered job results.
* Added: New hooks for customizing Application Form. Template files need to be updated if overridden in theme.
* Added: Specification Key option to Job Specifications settings.
* Added: Jetpack publicize feature support.
* Fixed: Conflict with Polylang plugin.
* Fixed: Shortcode returning blank screen with some page builder plugins. Template files need to be updated if overridden in theme.
* Fixed: Job specification settings validation issues.
* Fixed: Localization issues.
* Improved: Templating for Job Specifications settings based on Underscore.js.
* Other bug fixes and code improvements.

### V 1.2.1 - 2018-11-16
* Fixed: Job Application submission error when caching plugin is used
* Fixed: Application feedback mail issue when Non-English characters are used
* Fixed: Settings UI issues

### V 1.2.0 - 2018-10-17
* Added: Job posting structured data for better SEO
* Added: New hooks for managing job application form
* Fixed: Validation issue for Full Name field in job application form
* Improved: Functionality of the Settings page
* Other minor fixes and improvements

### V 1.1.2 - 2018-09-23
* Fixed: Plugin activation error due to conflict with other plugins, especially Yoast SEO

### V 1.1.1 - 2018-09-21
* Fixed: Plugin activation is terminated when plugin is activated through WP-CLI
* Fixed: Invalid error messages when reCAPTCHA is not enabled in Form settings
* Code improvements

### V 1.1.0 - 2018-09-12
* Added: Custom template support.
* Added: New hooks for better templating
* Added: reCAPTCHA feature for job application form
* Added: New job specifications display option on job detail page appearance settings
* Fixed: Job view count issue when caching plugin is used
* Minor bug fixes
* Overall code and performance improvement

### V 1.0.1 - 2018-08-22
* Added: Job specifications display options on job detail page appearance settings
* Added: Job status meta box on application detail screen
* Minor fixes and improvements

### V 1.0.0 - 2018-08-12
* Initial Release
