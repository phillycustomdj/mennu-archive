# mennu TRAVEL

The family travel journal runs as an isolated Cloudflare Worker at /travel, with the owner editor at /travel/admin. The existing archive application and its routing remain independent. Source is kept in this repository; deployment is managed through Cloudflare rather than Vercel because the existing apex website uses a Worker.

## Posting
Open the admin page on a phone; authenticate using the configured owner email and one-time code. Create a trip, compose an entry, attach photos or videos, save privately or publish. Editing a published entry saves changes privately until Publish is chosen again. Unpublish removes the public snapshot without deleting the draft.

## Storage and security
Use a dedicated private R2 binding named BUCKET. No public R2 domain is needed. Configure ACCESS_AUD, ACCESS_TEAM and OWNER_EMAIL as Worker environment bindings. A path-scoped Access application must protect the owner area including its descendants. The Worker independently verifies the signed Access JWT, checks its audience, issuer, expiry and owner email, and checks same-origin writes. Public attachment requests are authorized against the published snapshot. The journal is marked noindex; it remains accessible to anyone with the URL. Photos are re-encoded as JPEG; MP4/MOV clips undergo best-effort container metadata removal. Do not publish precise real-time locations or media that visually reveals them. Video compatibility varies by device/codec.

## Deployment
Use the Cloudflare Worker module entrypoint worker.mjs, the R2 binding and the Access settings above, plus exact /travel and /travel/* routes on the existing proxied host. No apex DNS change is required. Rollback consists of removing only the two travel routes or restoring the prior travel Worker version, leaving the original archive routes and private bucket untouched. No user data or deployment credentials belong in this public repository.

## Validation
Run `node travel/test.mjs` from the repo root. Tests use an in-memory R2 implementation to validate anonymous denial, draft isolation, upload, publish, media range requests, draft edits, stale-write handling, unpublish, delete, escaping and origin validation. Separately verify real R2 write/read/delete, public and private route status, and an owner sign-in and upload from a phone.

## Limits
30 media files per entry. Photos are resized to 2400 pixels on the longest side. MP4/MOV video up to 500 MiB (multipart for files above 80 MiB); video is not transcoded. Keep the editor open for uploads. Drafts are explicitly saved, not continuously autosaved. Exact rendering and playback should be verified on the owner's iPhone.
