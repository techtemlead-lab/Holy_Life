# Holy Life Phase 6 — E-commerce Operations

Phase 6 adds a transaction-safe catalog-to-order workflow to the existing Holy Life platform.

## Delivered

- Product categories, brands, products, images, variants and unique SKU management
- Public catalog, search, category filter and product detail pages
- Database-backed cart for authenticated users
- Verified-contact checkout with COD or manual payment reference
- Address and shipping-method snapshots
- Coupon limits, per-user limits and checkout-time validation
- Order price snapshots and idempotent checkout keys
- Serializable stock validation and ledger-based stock movements
- Customer order history, cancellation, refund request and verified-delivery reviews
- Admin product, inventory, order, payment, coupon, shipping, review and report pages
- RBAC enforcement, CSRF-style same-origin checks and audit logging
- Prisma migration, idempotent demo seed, tests and CI/CD deployment

## Safety rules

1. Product price and delivery totals are copied into the order; later catalog edits do not rewrite history.
2. Stock is never edited without a `StockMovement` record.
3. Checkout runs in a serializable transaction and has a unique checkout key.
4. Coupon limits are checked inside the checkout transaction.
5. A customer may cancel only before processing/shipment; status change, stock reversal and ledger writes are atomic.
6. Reviews require a delivered order containing that product.
7. Phase 6 refunds are full refunds only: the order must be delivered and fully paid, approval must precede completion, and duplicate completion is blocked.
8. Refunded status cannot be set directly from the order or payment forms; it is produced only by the refund workflow.
9. Manual references remain pending until an authorized admin verifies payment.

## Deferred

- SSLCOMMERZ/bKash gateway callbacks and webhook validation
- Courier provider APIs
- Abandoned-cart automation
- External Telegram/SMTP alerts
- Off-site R2/S3 backup

These deferred integrations require provider credentials and are not simulated as completed.
