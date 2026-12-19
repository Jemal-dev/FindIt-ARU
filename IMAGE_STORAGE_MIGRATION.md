# Item image storage migration notes

Local development continues to store item images in `server/uploads/items`. Local `item_images.storage_key` values remain UUID filenames such as `<uuid>.png`.

In production, new uploads use a private Vercel Blob store. The existing `item_images` table is unchanged. Production Blob keys use the form `items/<uuid>.<ext>` and are checked against the existing `storage_key VARCHAR(48)` limit before insertion. Temporary browser uploads use `pending/<user-id>/<uuid>.<ext>` and expire automatically after one day if they are abandoned.

Existing local images are not copied, deleted, or rewritten by the application. A production database import that contains old UUID-only keys will not have their local image bytes on Vercel, so those legacy image URLs will return not found until the files are migrated deliberately. To migrate them, copy each corresponding local file to the connected private Blob store, verify the image bytes and metadata, and update only that image row's `storage_key` to the new `items/<uuid>.<ext>` Blob pathname. Back up the database and the local image directory first; do not delete local files until each Blob copy and database reference is verified.

For production direct uploads, connect a **private** Blob store to the Vercel project and enable the OIDC connection. Presigned uploads use OIDC and the SDK verifies completion callbacks with Vercel's `BLOB_WEBHOOK_PUBLIC_KEY`. Vercel supplies `BLOB_STORE_ID`, `VERCEL_OIDC_TOKEN`, and `BLOB_WEBHOOK_PUBLIC_KEY` when the store connection is configured. No Blob credential is required for normal local XAMPP development.
