"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from "lucide-react";

export type CheckoutAddressOption = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  area: string | null;
  city: string;
  district: string | null;
  postalCode: string | null;
  isDefault: boolean;
};

export type CheckoutShippingOption = {
  id: string;
  label: string;
  description: string | null;
  estimatedDays: string | null;
  fee: number;
  freeAbove: number | null;
};

type AppliedCoupon = {
  code: string;
  discountTotal: number;
  message: string;
};

type CheckoutLiveContextValue = {
  subtotal: number;
  taxTotal: number;
  numberLocale: string;
  shippingOptions: CheckoutShippingOption[];
  selectedShippingId: string;
  setSelectedShippingId: (id: string) => void;
  shippingCost: number;
  appliedCoupon: AppliedCoupon | null;
  setAppliedCoupon: (coupon: AppliedCoupon | null) => void;
  paymentMethod: "CASH_ON_DELIVERY" | "MANUAL_PAYMENT" | "ONLINE_GATEWAY";
  setPaymentMethod: (method: "CASH_ON_DELIVERY" | "MANUAL_PAYMENT" | "ONLINE_GATEWAY") => void;
  selectedGatewayName: string | null;
  setSelectedGatewayName: (name: string | null) => void;
  grandTotal: number;
  formatBdt: (amount: number) => string;
};

const CheckoutLiveContext = createContext<CheckoutLiveContextValue | null>(null);

export function useOptionalCheckoutLive(): CheckoutLiveContextValue | null {
  return useContext(CheckoutLiveContext);
}

export function CheckoutLiveProvider({
  subtotal,
  taxTotal,
  numberLocale,
  shippingOptions,
  children,
}: {
  subtotal: number;
  taxTotal: number;
  numberLocale: string;
  shippingOptions: CheckoutShippingOption[];
  children: React.ReactNode;
}) {
  const [selectedShippingId, setSelectedShippingId] = useState<string>(
    shippingOptions[0]?.id ?? "",
  );
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH_ON_DELIVERY" | "MANUAL_PAYMENT" | "ONLINE_GATEWAY"
  >("CASH_ON_DELIVERY");
  const [selectedGatewayName, setSelectedGatewayName] = useState<string | null>(null);

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(numberLocale, {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 2,
      }),
    [numberLocale],
  );

  const activeShipping =
    shippingOptions.find((item) => item.id === selectedShippingId) ?? shippingOptions[0] ?? null;

  const shippingCost = activeShipping
    ? activeShipping.freeAbove != null && subtotal >= activeShipping.freeAbove
      ? 0
      : activeShipping.fee
    : 0;

  const discount = appliedCoupon?.discountTotal ?? 0;
  const grandTotal = Math.max(0, Math.round((subtotal - discount + shippingCost + taxTotal) * 100) / 100);

  const value: CheckoutLiveContextValue = {
    subtotal,
    taxTotal,
    numberLocale,
    shippingOptions,
    selectedShippingId,
    setSelectedShippingId,
    shippingCost,
    appliedCoupon,
    setAppliedCoupon,
    paymentMethod,
    setPaymentMethod,
    selectedGatewayName,
    setSelectedGatewayName,
    grandTotal,
    formatBdt: (amount: number) => formatter.format(amount),
  };

  return <CheckoutLiveContext.Provider value={value}>{children}</CheckoutLiveContext.Provider>;
}

export function CheckoutAddressFields({
  addresses,
  defaultName,
  defaultPhone,
  defaultEmail,
  labels,
}: {
  addresses: CheckoutAddressOption[];
  defaultName: string;
  defaultPhone: string;
  defaultEmail: string;
  labels: {
    savedAddresses: string;
    newAddress: string;
    defaultBadge: string;
    recipient: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    addressPlaceholder: string;
    area: string;
    district: string;
    postalCode: string;
  };
}) {
  const initialSelected = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const [selectedAddressId, setSelectedAddressId] = useState<string>(initialSelected?.id ?? "new");
  const [customerName, setCustomerName] = useState<string>(
    initialSelected?.recipientName || defaultName,
  );
  const [customerPhone, setCustomerPhone] = useState<string>(
    initialSelected?.phone || defaultPhone,
  );
  const [customerEmail, setCustomerEmail] = useState<string>(defaultEmail);
  const [city, setCity] = useState<string>(initialSelected?.city || "Dhaka");
  const [addressLine1, setAddressLine1] = useState<string>(initialSelected?.addressLine1 || "");
  const [area, setArea] = useState<string>(initialSelected?.area || "");
  const [district, setDistrict] = useState<string>(initialSelected?.district || "");
  const [postalCode, setPostalCode] = useState<string>(initialSelected?.postalCode || "");

  const pickSavedAddress = (addr: CheckoutAddressOption) => {
    setSelectedAddressId(addr.id);
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setAddressLine1(addr.addressLine1);
    setArea(addr.area ?? "");
    setCity(addr.city);
    setDistrict(addr.district ?? "");
    setPostalCode(addr.postalCode ?? "");
  };

  const resetToNewAddress = () => {
    setSelectedAddressId("new");
    setCustomerName(defaultName);
    setCustomerPhone(defaultPhone);
    setAddressLine1("");
    setArea("");
    setCity("Dhaka");
    setDistrict("");
    setPostalCode("");
  };

  return (
    <div className="space-y-4">
      {addresses.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <MapPin className="size-3.5 text-teal-600 dark:text-teal-400" />
              {labels.savedAddresses}
            </span>
            <button
              type="button"
              onClick={resetToNewAddress}
              className={`checkout-chip-btn ${selectedAddressId === "new" ? "is-active" : ""}`}
            >
              <Plus className="size-3" />
              <span>{labels.newAddress}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {addresses.map((addr) => {
              const isSelected = selectedAddressId === addr.id;
              return (
                <button
                  key={addr.id}
                  type="button"
                  onClick={() => pickSavedAddress(addr)}
                  className={`checkout-select-card ${isSelected ? "is-selected" : ""}`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <strong className="truncate text-xs font-semibold text-foreground">
                        {addr.label}
                      </strong>
                      {addr.isDefault ? (
                        <span className="rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                          {labels.defaultBadge}
                        </span>
                      ) : null}
                    </div>
                    <span className={`checkout-radio-dot ${isSelected ? "is-selected" : ""}`}>
                      {isSelected ? <Check className="size-2.5 text-white" /> : null}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-foreground">
                    {addr.recipientName} · {addr.phone}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                    {addr.addressLine1}
                    {addr.area ? `, ${addr.area}` : ""}, {addr.city}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="form-grid two commerce-checkout-fields">
        <label>
          {labels.recipient}
          <input
            autoComplete="name"
            name="customerName"
            onChange={(e) => setCustomerName(e.target.value)}
            required
            value={customerName}
          />
        </label>
        <label>
          {labels.phone}
          <input
            autoComplete="tel"
            name="customerPhone"
            onChange={(e) => setCustomerPhone(e.target.value)}
            required
            value={customerPhone}
          />
        </label>
        <label>
          {labels.email}
          <input
            autoComplete="email"
            name="customerEmail"
            onChange={(e) => setCustomerEmail(e.target.value)}
            type="email"
            value={customerEmail}
          />
        </label>
        <label>
          {labels.city}
          <input
            autoComplete="address-level2"
            name="city"
            onChange={(e) => setCity(e.target.value)}
            required
            value={city}
          />
        </label>
        <label className="span-2">
          {labels.address}
          <input
            autoComplete="street-address"
            name="addressLine1"
            onChange={(e) => setAddressLine1(e.target.value)}
            placeholder={labels.addressPlaceholder}
            required
            value={addressLine1}
          />
        </label>
        <label>
          {labels.area}
          <input name="area" onChange={(e) => setArea(e.target.value)} value={area} />
        </label>
        <label>
          {labels.district}
          <input
            autoComplete="address-level1"
            name="district"
            onChange={(e) => setDistrict(e.target.value)}
            value={district}
          />
        </label>
        <label>
          {labels.postalCode}
          <input
            autoComplete="postal-code"
            name="postalCode"
            onChange={(e) => setPostalCode(e.target.value)}
            value={postalCode}
          />
        </label>
      </div>
    </div>
  );
}

export function CheckoutShippingAndCoupon({
  shippingLabel,
  couponLabel,
  optionalLabel,
}: {
  shippingLabel: string;
  couponLabel: string;
  optionalLabel: string;
}) {
  const ctx = useOptionalCheckoutLive();
  const [couponInput, setCouponInput] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  if (!ctx) return null;

  const selectedMethod =
    ctx.shippingOptions.find((item) => item.id === ctx.selectedShippingId) ??
    ctx.shippingOptions[0] ??
    null;

  const freeThreshold = selectedMethod?.freeAbove ?? null;
  const remainingForFree =
    freeThreshold != null && ctx.subtotal < freeThreshold
      ? Math.max(0, freeThreshold - ctx.subtotal)
      : 0;
  const progressPercent =
    freeThreshold && freeThreshold > 0
      ? Math.min(100, Math.round((ctx.subtotal / freeThreshold) * 100))
      : 0;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError("Enter a coupon code first.");
      return;
    }
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const response = await fetch("/api/commerce/coupon/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ couponCode: code }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        discountTotal?: number;
        message?: string;
      };
      if (!response.ok || !data.ok || !data.code) {
        ctx.setAppliedCoupon(null);
        setCouponError(data.message || "Coupon is invalid or not eligible.");
        return;
      }
      ctx.setAppliedCoupon({
        code: data.code,
        discountTotal: Number(data.discountTotal ?? 0),
        message: data.message || `${data.code} applied`,
      });
      setCouponInput(data.code);
    } catch {
      setCouponError("Unable to verify coupon right now.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  return (
    <div className="space-y-4">
      <input name="shippingMethodId" type="hidden" value={ctx.selectedShippingId} />

      <div>
        <span className="mb-2 block text-xs font-semibold text-foreground">{shippingLabel}</span>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ctx.shippingOptions.map((method) => {
            const isSelected = method.id === ctx.selectedShippingId;
            const isFree = method.freeAbove != null && ctx.subtotal >= method.freeAbove;
            return (
              <button
                key={method.id}
                type="button"
                onClick={() => ctx.setSelectedShippingId(method.id)}
                className={`checkout-select-card ${isSelected ? "is-selected" : ""}`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Truck className="size-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    <strong className="truncate text-xs font-semibold text-foreground">
                      {method.label}
                    </strong>
                  </div>
                  <strong className="shrink-0 text-xs font-bold tabular-nums text-foreground">
                    {isFree ? (
                      <span className="text-emerald-600 dark:text-emerald-400">FREE</span>
                    ) : (
                      ctx.formatBdt(method.fee)
                    )}
                  </strong>
                </div>
                {method.estimatedDays || method.description ? (
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {[method.estimatedDays, method.description].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {method.freeAbove != null && !isFree ? (
                  <p className="mt-1 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                    Free shipping on orders {ctx.formatBdt(method.freeAbove)}+
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>

        {freeThreshold != null ? (
          <div className="mt-2.5 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-foreground">
                {remainingForFree === 0
                  ? "Unlocked free delivery on this order"
                  : `Add ${ctx.formatBdt(remainingForFree)} more to unlock free delivery`}
              </span>
              <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                {progressPercent}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-teal-600 transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-foreground" htmlFor="checkout-coupon-input">
          {couponLabel}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Tag className="pointer-events-none absolute top-3 left-3 size-3.5 text-muted-foreground" />
            <input
              className="checkout-coupon-input"
              id="checkout-coupon-input"
              name="couponCode"
              onChange={(e) => {
                setCouponInput(e.target.value);
                if (ctx.appliedCoupon && e.target.value.trim().toUpperCase() !== ctx.appliedCoupon.code) {
                  ctx.setAppliedCoupon(null);
                }
              }}
              placeholder={optionalLabel}
              value={couponInput}
            />
          </div>
          <button
            type="button"
            disabled={checkingCoupon}
            onClick={handleApplyCoupon}
            className="checkout-secondary-btn"
          >
            {checkingCoupon ? "Checking..." : "Apply code"}
          </button>
        </div>

        {ctx.appliedCoupon ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              {ctx.appliedCoupon.message}
            </span>
            <button
              type="button"
              onClick={() => {
                ctx.setAppliedCoupon(null);
                setCouponInput("");
                setCouponError(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium hover:underline"
            >
              <X className="size-3" />
              Remove
            </button>
          </div>
        ) : null}

        {couponError ? (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{couponError}</p>
        ) : null}
      </div>
    </div>
  );
}

export function CheckoutLiveTotals({
  subtotalLabel,
  deliveryLabel,
  discountLabel,
  taxLabel,
  totalLabel,
}: {
  subtotalLabel: string;
  deliveryLabel: string;
  discountLabel: string;
  taxLabel: string;
  totalLabel: string;
}) {
  const ctx = useOptionalCheckoutLive();
  if (!ctx) return null;

  return (
    <div className="checkout-summary-totals text-xs">
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">{subtotalLabel}</span>
        <strong className="font-semibold tabular-nums text-foreground">
          {ctx.formatBdt(ctx.subtotal)}
        </strong>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">{deliveryLabel}</span>
        <strong className="font-semibold tabular-nums text-foreground">
          {ctx.shippingCost === 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400">FREE</span>
          ) : (
            ctx.formatBdt(ctx.shippingCost)
          )}
        </strong>
      </div>
      {ctx.appliedCoupon ? (
        <div className="flex items-center justify-between gap-3 text-emerald-700 dark:text-emerald-300">
          <span>
            {discountLabel} ({ctx.appliedCoupon.code})
          </span>
          <strong className="font-semibold tabular-nums">
            -{ctx.formatBdt(ctx.appliedCoupon.discountTotal)}
          </strong>
        </div>
      ) : null}
      {ctx.taxTotal > 0 ? (
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">{taxLabel}</span>
          <strong className="font-semibold tabular-nums text-foreground">
            {ctx.formatBdt(ctx.taxTotal)}
          </strong>
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
        <span className="font-semibold text-foreground">{totalLabel}</span>
        <strong className="text-lg font-bold tabular-nums text-foreground">
          {ctx.formatBdt(ctx.grandTotal)}
        </strong>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-teal-200/70 bg-teal-50/50 px-3 py-2 text-[11px] text-muted-foreground dark:border-teal-800/50 dark:bg-teal-950/30">
        <ShieldCheck className="size-4 shrink-0 text-teal-600 dark:text-teal-400" />
        <span>
          {ctx.paymentMethod === "ONLINE_GATEWAY"
            ? `Redirecting to ${ctx.selectedGatewayName || "online gateway"} after order verification`
            : ctx.paymentMethod === "MANUAL_PAYMENT"
              ? "Order will be placed as Pending Verification until admin matches your TrxID"
              : "Pay cash upon verified delivery at your doorstep"}
        </span>
      </div>
    </div>
  );
}

export function CheckoutSubmitButton({
  disabled,
  placeOrderLabel,
}: {
  disabled: boolean;
  placeOrderLabel: string;
}) {
  const ctx = useOptionalCheckoutLive();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const form = buttonRef.current?.form;
    if (!form) return;
    const onSubmit = () => setSubmitting(true);
    const onPageShow = () => setSubmitting(false);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const label = submitting
    ? "Processing..."
    : ctx
      ? ctx.paymentMethod === "ONLINE_GATEWAY"
        ? `Pay ${ctx.formatBdt(ctx.grandTotal)}`
        : ctx.paymentMethod === "MANUAL_PAYMENT"
          ? `Submit order & TrxID · ${ctx.formatBdt(ctx.grandTotal)}`
          : `${placeOrderLabel} · ${ctx.formatBdt(ctx.grandTotal)}`
      : placeOrderLabel;

  return (
    <button
      ref={buttonRef}
      className="checkout-primary-submit-btn"
      disabled={disabled || submitting}
      type="submit"
    >
      <Lock className="size-4" />
      <span>{label}</span>
    </button>
  );
}
