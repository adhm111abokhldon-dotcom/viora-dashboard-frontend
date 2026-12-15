# Order actions

Both the queue and the order header use OrderActions. The numeric Nest id determines the URL. A non-null legacyMongoId identifies an imported order. The external orderId may contain a historical 24-character value, so Pending edits only send changed fields. Nest restricts new orderId values to ten characters.

Delivery and cancellation require Pending status and use separate bodyless PATCH requests. A delivered order with known payment can be collected or reversed. Cancelled orders can be archived and restored. Native cancelled orders have no edit operation.

## Imported details

Nest requires a trusted server for PATCH /orders/:id/legacy-details. The dashboard's local browser session cannot authorize this operation. Set these environment variables on the Next.js server and restart it.

- LEGACY_ADMIN_TOKEN must match the Nest server secret. Keep this value exclusively on the servers.
- LEGACY_OPERATOR_SHA256 is the 64-character hexadecimal SHA-256 digest of a separate, randomly generated high-entropy operator credential. Give the original operator credential only to authorized administrators via a password manager. Never reuse the Nest token.
- NEXT_PUBLIC_API_URL must point to the trusted Nest API base including /api. Use HTTPS outside local testing.

Do not prefix either credential variable with NEXT_PUBLIC_. Restrict access to the dashboard and rate-limit administrative requests at deployment. Rotate the operator credential when access changes. This is a shared administrator credential and does not provide individual operator attribution.

The server action validates the credential and sends only changed address, adId and isPaymentReceived fields. Unknown payment stays null until an explicit selection. Protected fields are read-only when server configuration is missing. Regular Pending edits and delivery remain independent. Save protected changes separately before leaving the edit page.
