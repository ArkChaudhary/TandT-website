Implementation plan
Nine phases, in order. Fix what can lose orders first, then rebuild the look, then add features. Status notes sit under each phase that has been worked on.
The idea every phase serves
• Why: getting an everyday thing should be as easy as asking someone who says yes.
• How: each product says plainly what it is and what it costs, and a real person answers. No account, no checkout.
• What: home, kitchen, cleaning, puja, personal care, pet and bag essentials.
• Voice: products can speak: “I am a brass diya. I am available.” Buttons stay ordinary.
• Signature: a lit marigold dot. It means someone is here to answer. It is not a stock indicator.
• Familiar with novelty: the shop, search and order list work as people expect. The helix, the dot and the receipt make it memorable.
• Meaning over decoration: each effect must show what is happening or help tell the story. Otherwise it goes.
• Story sells: the customer should feel why to buy here, then find the order button easily.
How to run each phase
1.  Work on one phase only, on its own git branch.
2.  Run npm run build, then check the pages on a phone and a desktop.
3.  Commit, note what is done in docs/progress.md, and get approval before the next phase.
The Playwright tests are out of date. Update the tests for each area as you change it.
Phase 0: stop losing orders
1.  In site.json, add the country code to whatsapp and phone. ( done )
2.  In admin.js, count a failed sign-in only when the password is rejected, not on network errors.
3.  Do not sign the client out when the database cannot be reached. Show a message and a Retry button.
4.  In product-data.mjs, treat an empty list from the database as empty, so deleted products stay deleted.
5.  Remove the leftover tt-update/ folder once you confirm it has been applied.
Done when: a test order arrives on the right phone, and going offline neither locks nor signs out the admin.
**Status (2026-12-27): code done, one check left.**
- Steps 2 to 5 are done. `tt-update/analytics.sql` moved to `database/analytics.sql`; run it again in Supabase if the anonymous-count change has not been applied there.
- Also fixed: WhatsApp links broke once `site.json` numbers had `+` and spaces.
- Left for you: `site.json` still has the placeholder number `+91 9999999999`. Put in the real one and send a test order.
Phase 1: survive a paused database
1.  Extend sync-products.mjs to save the product list and download the photos to your hosting.
2.  Let product-data.mjs accept those local photo paths. Today it accepts only full https: addresses.
3.  Run it daily and publish the files: GitHub Actions with FTP upload, or a small PHP script on GoDaddy cron.
4.  Keep the last good list in the browser and show it at once while fetching a fresh one.
Done when: with a wrong Supabase address, the shop still shows current products with photos. The paid Supabase plan is the only guarantee against pausing.
**Status (2026-12-27): code done, hosting setup left.**
- Steps 1, 2 and 4 are done. For step 3, `.github/workflows/publish-products.yml` runs daily at 02:00 India time.
- Left for you: add the GitHub secrets `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` and `FTP_DIR`, run the workflow once by hand, then do the "wrong Supabase address" check on the live site.
- Before building for a manual upload, run `npm run sync-products`, or the upload replaces the host's backup with an older one.
- A visitor with a cached list sees it at once; the page updates when the fresh list arrives.
Phase 2: rename to I am Available
1.  Mock up the logo (name plus dot), a favicon and the descriptor “everyday things for your home”. Get the client’s approval.
2.  Read the name and contact details from one config wherever possible.
3.  Replace the old name in the header, footer, loader, page titles, social tags, messages, 3D tile text and config defaults.
4.  Keep the TT- product codes and tt- browser keys.
5.  Check the trademark with IP India and choose a domain.
Done when: no visitor can see “Tusk” anywhere.
**Status (2026-12-27): code done, client approval left.**
- Steps 2 to 4 are done. The logo is the name plus a marigold dot, with a dot favicon.
- Left for you: client approval of the logo, the IP India trademark check, a domain and a new business email.
Phase 3: one minimal design system
The base is Refero’s Shop style, adapted: white space, large rounded product cards, one accent, big type.
1.  Mock up the home hero and a product card first, and get approval.
2.  Set the colours in tokens.css: paper #FFFFFF, shelf #EEF0EC, ink #17211B, green #1F5C46 for buttons, marigold #FFB000 for the dot only.
3.  Self-host Anek Latin for headlines and keep Instrument Sans for text.
4.  Merge the overlapping style sheets and remove hard-coded colours, including those in scene-about.js.
5.  Give every button hover, pressed, busy and disabled states, with a fixed width so labels do not shift it.
Done when: all public pages look like one site.
Phase 4: pages and story
1.  Home, in order: helix hero, categories, featured products, story, About ring, bulk orders, contact band.
2.  In the hero, let the product you point at speak its line. On phones, use the card at the front.
3.  Tell the story with Baseline’s calm scroll: why, how, what, one beat at a time, with plenty of space. Never trap the scroll.
4.  Flip one story headline between product names (Split Flap Text).
5.  Rename “How to order” to “Order here by ...” using the client’s final words.
6.  Add skeletons for cards and the product page, and Retry on load errors.
7.  Empty states: “Clear filters” and “Ask us for it” on search; a shop link on an empty order list.
8.  Add CSS cross-document view transitions between pages.
9.  Stop layout shift: reserve space for grids and filter chips, and preload fonts.
Done when: nothing jumps while loading, and pages work at 360, 768, 1366 and 1920 px. With reduced motion, everything is readable and still.
Phase 5: smooth helix and product transition
Most of this is in scene-hero.js.
1.  Ease the helix toward the scroll position instead of snapping to it.
2.  Use small product images, ready before the helix appears.
3.  Test what is under the pointer at most once per frame.
4.  Lower the rendering resolution on phones.
5.  Respond to a click at once: the card comes forward and the others fade.
6.  Grow that card’s picture into the product photo. The product page must show the same image immediately.
7.  Reset the helix when the visitor presses Back.
Browsers without view transitions simply open the page.
Done when: scrolling feels even on a mid-range phone, every tap responds instantly, and Back works.
Phase 6: fast photos
1.  On upload, the admin saves 400 px and 1200 px copies in WebP, or JPEG where the browser cannot make WebP.
2.  Show a clear message for unsupported photo types such as HEIC, and a progress bar while uploading.
3.  Cards, gallery and helix pick the right size. Lazy loading stays.
4.  Add a one-time button that converts existing photos.
5.  Delete both copies when a photo is removed.
Done when: the shop grid downloads only small images.
**Status (2026-12-27): done, check with real photos.** Done before Phases 2 to 5 because it needs no client approval.
- Each upload is saved as `-400` and `-1200` files. Cards, thumbnails and both 3D scenes use the 400 px copy; the product page uses the 1200 px one.
- The dashboard shows a "Make N old photos faster" button only while older photos exist. It removes the old files after saving the new ones.
- The daily backup copies both sizes.
Phase 7: faster ordering and the tear-off receipt
Rebuild the Kokonut behaviours in plain JavaScript; its components are React.
1.  Add “Order now” on each product page.
2.  Cart Button feedback on adding, and the dot travels to the order list (GSAP Flip).
3.  Plus and minus steppers, and Undo after removing an item.
4.  A floating order bar on phones (Status Island) with count and total.
5.  Order flow: review, optional name and area (remembered on the device), then choose WhatsApp, email or copy.
6.  The receipt prints line by line with an order reference. Tearing it opens the chosen app with the message filled in.
7.  Also offer a plain button and Enter or Space for people who do not drag. Show a direct link if the app does not open.
8.  Say clearly that nothing is sent until they press send. Long orders use copy.
9.  Count the tear in analytics, and offer “Order the same again” next visit.
10.  Use the same receipt for bulk enquiries.
Done when: a first-time visitor can go from a product to a filled WhatsApp message in a few taps, on Android and iPhone.
**Status (2026-12-27): code done, real-phone check left.** Built before Phases 3 to 5.
- All ten steps are in. "Order now" opens the whole order list at the details step.
- Changed on request: no pulling. The slip prints like a receipt printer, and the order button tears it off before opening the app (anime.js).
- The list is kept after tearing, because the site cannot know the message was sent. A button clears it.
- Bulk enquiries use the same slip. The contact form is unchanged.
- Left for you: try the animation and the buttons on an Android phone and an iPhone, after the real number is in `site.json`.
Phase 8: launch
1.  Get the shipping, returns, terms and privacy text approved by the client.
2.  Set the domain, siteUrl, SSL and the redirect in .htaccess.
3.  Send test orders by every channel from real phones.
4.  Sign in to the admin, add a product with a photo, and check it on the shop.
5.  Update the README and decisions notes.
Later
• Hide or draft a product, bulk price editing and CSV import.
• Bulk price tiers and shareable order lists.
• Recently viewed, Hindi, and an installable offline app.
• Razorpay, which needs a server-side payment step.
Redis and extra search debounce are left out: there is no app server, and search sends no requests.
Still needed from the client
• The full wording of “Order here by ...”.
• Approval of the logo, hero and card mock-ups.
• Real product photos, missing prices and policy text.