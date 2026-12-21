import "./helpers";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { addCartItem, checkout, CommerceError, transitionOrderStatus } from "../../src/lib/commerce/service";
import {
  ensurePaymentAccount,
  FinanceError,
  recordVerifiedTransaction,
  reviewPendingTransaction,
  submitManualPayment,
} from "../../src/lib/finance/service";
import { cancelAbandonedOnlineOrders } from "../../src/lib/payments/gateway/service";
import { cleanupUserResidue, disconnectLiveDb, getLiveDb, uniqueTag } from "./helpers";

after(async () => {
  await disconnectLiveDb();
});

test("Commerce stock ledger, Phase 9 finance reconciliation, cancellation restock, and abandoned online auto-cancel", async () => {
  const db = await getLiveDb();
  const tag = uniqueTag("comm");

  let userId = "";
  let categoryId = "";
  let productId = "";
  let variantId = "";
  let shippingMethodId = "";
  let couponId = "";
  const orderIds: string[] = [];
  const accountIds: string[] = [];

  try {
    const user = await db.user.create({
      data: {
        name: `Buyer ${tag}`,
        email: `${tag}@integration.test`,
        phone: `018${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });
    userId = user.id;

    const category = await db.productCategory.create({
      data: { name: `Category ${tag}`, slug: `cat-${tag}`, isActive: true },
    });
    categoryId = category.id;

    const product = await db.product.create({
      data: {
        categoryId: category.id,
        name: `Product ${tag}`,
        slug: `prod-${tag}`,
        status: "ACTIVE",
        taxRate: 0,
      },
    });
    productId = product.id;

    const variant = await db.productVariant.create({
      data: {
        productId: product.id,
        sku: `SKU-${tag}`.toUpperCase(),
        name: "Standard Pack",
        price: 500,
        stockOnHand: 10,
        isDefault: true,
        isActive: true,
      },
    });
    variantId = variant.id;

    const shipping = await db.shippingMethod.create({
      data: {
        code: `SHIP-${tag}`.toUpperCase(),
        name: "Integration Courier",
        fee: 100,
        isActive: true,
      },
    });
    shippingMethodId = shipping.id;

    const coupon = await db.coupon.create({
      data: {
        code: `COUP-${tag}`.toUpperCase(),
        name: "Integration 50 BDT Off",
        type: "FIXED",
        value: 50,
        perUserLimit: 2,
        isActive: true,
      },
    });
    couponId = coupon.id;

    // Cart validation enforces available stock
    await assert.rejects(() => addCartItem(user.id, variant.id, 20), CommerceError);
    await addCartItem(user.id, variant.id, 3);

    const checkoutKey = `chk-${tag}`;
    const order = await checkout({
      userId: user.id,
      checkoutKey,
      customerName: user.name,
      customerPhone: user.phone!,
      customerEmail: user.email,
      addressLine1: "House 10, Road 4",
      addressLine2: null,
      area: "Dhanmondi",
      city: "Dhaka",
      district: "Dhaka",
      postalCode: "1209",
      shippingMethodId: shipping.id,
      couponCode: coupon.code,
      paymentMethod: "MANUAL_PAYMENT",
      manualPaymentReference: `REF-${tag}`,
      customerNote: null,
    });
    orderIds.push(order.id);

    assert.equal(Number(order.subtotal), 1500);
    assert.equal(Number(order.discountTotal), 50);
    assert.equal(Number(order.shippingTotal), 100);
    assert.equal(Number(order.grandTotal), 1550);

    const afterSaleVariant = await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    assert.equal(afterSaleVariant.stockOnHand, 7);

    const saleMovements = await db.stockMovement.findMany({
      where: { variantId: variant.id, referenceId: order.id, type: "SALE" },
    });
    assert.equal(saleMovements.length, 1);
    assert.equal(saleMovements[0]?.quantity, -3);
    assert.equal(saleMovements[0]?.balanceAfter, 7);

    // Idempotent checkout returns same order without deducting stock twice
    const duplicateOrder = await checkout({
      userId: user.id,
      checkoutKey,
      customerName: user.name,
      customerPhone: user.phone!,
      customerEmail: user.email,
      addressLine1: "House 10, Road 4",
      addressLine2: null,
      area: "Dhanmondi",
      city: "Dhaka",
      district: "Dhaka",
      postalCode: "1209",
      shippingMethodId: shipping.id,
      couponCode: coupon.code,
      paymentMethod: "MANUAL_PAYMENT",
      manualPaymentReference: `REF-${tag}`,
      customerNote: null,
    });
    assert.equal(duplicateOrder.id, order.id);
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockOnHand, 7);

    // Finance ledger sync: manual submit -> verify -> settle -> partial refund
    const account = await ensurePaymentAccount({
      userId: user.id,
      domain: "COMMERCE",
      referenceType: "CommerceOrder",
      referenceId: order.id,
      referenceCode: order.code,
      description: `Order ${order.code}`,
      amountDue: order.grandTotal,
      currency: "BDT",
    });
    accountIds.push(account.id);

    const pendingTx = await submitManualPayment({
      accountId: account.id,
      userId: user.id,
      amount: 550,
      method: "BKASH",
      transactionReference: `BK-${tag}`,
      note: "Partial advance",
    });
    assert.equal(
      (await db.paymentAccount.findUniqueOrThrow({ where: { id: account.id } })).status,
      "PENDING_VERIFICATION",
    );
    assert.equal(
      (await db.commerceOrder.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus,
      "PENDING_VERIFICATION",
    );

    await reviewPendingTransaction({
      transactionId: pendingTx.id,
      actorId: user.id,
      status: "VERIFIED",
      note: "Verified partial advance",
    });
    const partialAccount = await db.paymentAccount.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(partialAccount.status, "PARTIAL");
    assert.equal(Number(partialAccount.paidAmount), 550);
    assert.equal((await db.commerceOrder.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus, "PARTIAL");

    // Overpayment and over-refund guards
    await assert.rejects(
      () =>
        recordVerifiedTransaction({
          accountId: account.id,
          actorId: user.id,
          type: "PAYMENT",
          amount: 1200,
        }),
      FinanceError,
    );

    await recordVerifiedTransaction({
      accountId: account.id,
      actorId: user.id,
      type: "PAYMENT",
      amount: 1000,
      method: "CASH",
      note: "Remaining balance paid",
    });
    const paidAccount = await db.paymentAccount.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(paidAccount.status, "PAID");
    assert.equal(Number(paidAccount.paidAmount), 1550);
    assert.equal((await db.commerceOrder.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus, "PAID");

    await recordVerifiedTransaction({
      accountId: account.id,
      actorId: user.id,
      type: "REFUND",
      amount: 200,
      note: "Adjustment refund",
    });
    await assert.rejects(
      () =>
        recordVerifiedTransaction({
          accountId: account.id,
          actorId: user.id,
          type: "REFUND",
          amount: 1500,
        }),
      FinanceError,
    );

    // Order cancellation restores stock idempotently
    const cancelled = await transitionOrderStatus({
      orderId: order.id,
      nextStatus: "CANCELLED",
      actorId: user.id,
      note: "Integration cancellation",
    });
    assert.equal(cancelled.changed, true);
    assert.equal(cancelled.order.status, "CANCELLED");
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockOnHand, 10);

    const secondCancel = await transitionOrderStatus({
      orderId: order.id,
      nextStatus: "CANCELLED",
      actorId: user.id,
      note: "Repeat cancellation",
    });
    assert.equal(secondCancel.changed, false);
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockOnHand, 10);

    // Abandoned ONLINE_GATEWAY order auto-cancel & stock restock
    await addCartItem(user.id, variant.id, 2);
    const onlineOrder = await checkout({
      userId: user.id,
      checkoutKey: `chk-online-${tag}`,
      customerName: user.name,
      customerPhone: user.phone!,
      customerEmail: user.email,
      addressLine1: "House 20, Road 8",
      addressLine2: null,
      area: "Banani",
      city: "Dhaka",
      district: "Dhaka",
      postalCode: "1213",
      shippingMethodId: shipping.id,
      couponCode: null,
      paymentMethod: "ONLINE_GATEWAY",
      manualPaymentReference: null,
      customerNote: null,
    });
    orderIds.push(onlineOrder.id);
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockOnHand, 8);

    const onlineAccount = await ensurePaymentAccount({
      userId: user.id,
      domain: "COMMERCE",
      referenceType: "CommerceOrder",
      referenceId: onlineOrder.id,
      referenceCode: onlineOrder.code,
      description: `Abandoned test ${onlineOrder.code}`,
      amountDue: onlineOrder.grandTotal,
      currency: "BDT",
    });
    accountIds.push(onlineAccount.id);

    const ninetyMinutesAgo = new Date(Date.now() - 90 * 60_000);
    await db.paymentGatewayAttempt.create({
      data: {
        code: `GW-${tag}`.toUpperCase(),
        accountId: onlineAccount.id,
        userId: user.id,
        provider: "BKASH",
        status: "EXPIRED",
        idempotencyKey: `idem-${tag}`,
        providerTransactionId: `PTR-${tag}`.toUpperCase(),
        amount: onlineOrder.grandTotal,
        currency: "BDT",
        expiresAt: ninetyMinutesAgo,
        updatedAt: ninetyMinutesAgo,
      },
    });
    await db.commerceOrder.update({
      where: { id: onlineOrder.id },
      data: { createdAt: ninetyMinutesAgo },
    });

    const sweep = await cancelAbandonedOnlineOrders({ now: new Date() });
    assert.ok(sweep.cancelled >= 1, "Expected abandoned online order to be auto-cancelled.");
    const cancelledOnline = await db.commerceOrder.findUniqueOrThrow({ where: { id: onlineOrder.id } });
    assert.equal(cancelledOnline.status, "CANCELLED");
    assert.ok(cancelledOnline.cancellationReason?.includes("Automatically cancelled"));
    assert.equal((await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockOnHand, 10);
  } finally {
    if (orderIds.length || userId) {
      await cleanupUserResidue(db, userId ? [userId] : []);
      if (orderIds.length) {
        await db.auditLog.deleteMany({ where: { targetId: { in: orderIds } } });
      }
      if (accountIds.length) {
        await db.paymentGatewayAttempt.deleteMany({ where: { accountId: { in: accountIds } } });
        await db.paymentTransaction.deleteMany({ where: { accountId: { in: accountIds } } });
        await db.paymentAccount.deleteMany({ where: { id: { in: accountIds } } });
      }
      if (orderIds.length) {
        await db.orderStatusHistory.deleteMany({ where: { orderId: { in: orderIds } } });
        await db.couponRedemption.deleteMany({ where: { orderId: { in: orderIds } } });
      }
      if (variantId) {
        await db.stockMovement.deleteMany({ where: { variantId } });
        await db.commerceCartItem.deleteMany({ where: { variantId } });
      }
      if (orderIds.length) {
        await db.commerceOrderItem.deleteMany({ where: { orderId: { in: orderIds } } });
        await db.commerceOrder.deleteMany({ where: { id: { in: orderIds } } });
      }
      if (userId) {
        await db.commerceCart.deleteMany({ where: { userId } });
        await db.commerceAddress.deleteMany({ where: { userId } });
      }
    }
    if (couponId) await db.coupon.deleteMany({ where: { id: couponId } });
    if (shippingMethodId) await db.shippingMethod.deleteMany({ where: { id: shippingMethodId } });
    if (variantId) await db.productVariant.deleteMany({ where: { id: variantId } });
    if (productId) await db.product.deleteMany({ where: { id: productId } });
    if (categoryId) await db.productCategory.deleteMany({ where: { id: categoryId } });
    if (userId) await db.user.deleteMany({ where: { id: userId } });
  }
});
