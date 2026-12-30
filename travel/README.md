# mennu BLOG

A general-purpose personal blog, with public posts at https://mennu.com/blog and private posting at https://mennu.com/blog/admin. The existing Cloudflare Worker and private R2 bucket from mennu TRAVEL are reused; the legacy resource names and directory are deliberately retained to avoid moving data or replacing infrastructure.

## Posting
Sign in on a phone using the configured owner email and one-time code. Write as little or as much as desired; titles, tags (comma-separated), text and media are optional individually. A published post must have at least one title, text or attachment. Save drafts privately and publish explicitly. Editing a published post preserves its earlier public version until Publish is selected. Unpublish hides the public version without deleting the draft.

## Public blog
Posts appear newest date first, with direct links via the date or title. Tags are optional and clickable to filter the feed. Legacy trip names are shown as tags when no explicit tags exist, without rewriting old records. Legacy travel URLs redirect to their matching blog URLs, preserving entry IDs and query strings. The storage records and attachments have not moved.

## Storage and security
The existing private R2 binding BUCKET stays unchanged. Configure ACCESS_AUD, ACCESS_TEAM and OWNER_EMAIL as runtime bindings. The same path-scoped Access app now protects /blog/admin and descendants. The Worker verifies the JWT and same-origin writes, and public media access is checked against the published snapshot. The blog remains noindex, but published content is publicly accessible to anyone with the URL. Photos are re-encoded; MP4/MOV container metadata is stripped on a best-effort basis. Avoid sharing precise live locations.

## Deployment
The module entrypoint is travel/worker.mjs. The original Worker handles both /blog and /blog/* and the legacy /travel and /travel/* routes for redirects. No changes to apex DNS or the existing archive Worker. Roll back by restoring the previous Worker version and changing the Access app domain back to /travel/admin, then removing only the new blog route pair. Keep the R2 bucket intact and private. No credentials or user data belong in this public repository.

## Validation
Run `node travel/test.mjs` from the repo root. Tests exercise privacy, media upload, publishing, draft edits, unpublishing, deletion, escaping, stale writes, CSRF checks, chronological ordering, title/tag-free posts, tag filters, legacy records and redirects. Validate the public site and Access login on deployment; the owner's signed-in iPhone upload is a separate end-to-end check.

## Limits
30 attachments per post. Photos are resized to 2400 pixels on the longest side; video up to 500 MiB (multipart above 80 MiB), not transcoded. Keep the editor open during uploads. Tags: up to 12 distinct tags, 60 characters each. Drafts are explicitly saved.

## Video previews and homepage (December 29, 2026)
Videos use actual JPEG frame posters, as on balls.mennu.com. Future uploads attempt to capture a frame on-device; the still is stored privately alongside its video and served only when the video is published (or the owner is signed in). Existing public museum videos were backfilled without changing their entries. Poster creation can fail on an unsupported browser/codec; the video itself still uploads. The archive production Worker's homepage module now places a direct mennu BLOG link alongside the four section buttons and moves the existing /archive/blog/ card into Project Archive under Blog Archive; the separate original Blogger card and all existing tabs remain. The blog route and archive URL are distinct. The deployed homepage module was edited in place, retaining the other modules and existing static assets.

## Share cards and album links
Published post pages emit Open Graph and Twitter metadata with the first photo by default (video still fallback). An owner-selected attachment overrides the default when available. The public blog index uses the newest displayed post as its share image source. Draft selections do not change published share cards until publishing. Individual attachments support optional HTTPS links, with Spotify and Apple Music album links labeled automatically. A linked photo is also clickable. Links and selection are stored in the entry snapshot; historical entries work without migration. Messaging apps may cache older previews. Owner-side selection and album link entry still need an iPhone UX check.

## The Crate
The public gallery at https://mennu.com/blog/crate is built automatically from published posts tagged `The Crate` (case-insensitive). One image attachment per record, with the artist and album in its caption and the preferred verified full-album HTTPS listening link. Leave the link empty only after checking for legitimate streaming options. The gallery links each photo to a detail page, filters streamable and elusive records, and never includes drafts. The regular chronological feed shows crate outings as compact image grids. The same post editor, private R2 bucket, share selection, and publication process are reused; there is no duplicated record database. Search Spotify first, then Apple Music, Tidal, Bandcamp, SoundCloud, and artist/label/authorized YouTube releases. A missing link displays “Not found on streaming. Next time you see it in the wild, buy it!” rather than claiming universal unavailability. The preferred link is stored, not every alternate platform. Tests exercise gallery/detail routing, filters, and published-snapshot privacy.

## Record listening players
Record detail pages embed official Spotify and Apple Music album players when a recognized album URL is present. The gallery and chronological entry grids use lightweight direct text links, not embedded iframes. An additional optional `appleLink` on each attachment is editable from the phone and validated as an Apple Music album URL; the primary `link` remains preferred. Existing Apple-only links continue to work. Only exact allowed provider hosts and album paths generate iframes; other verified services use text links. The record detail CSP allows only the two official player origins. The gallery, admin and unrelated posts retain their restrictive CSP. Full playback depends on the provider, account, and region; previews may be limited. The original entry and its photos remain in the private R2-backed publishing model.
