import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dismissToast, subscribeToasts, toast, type ToastItem } from "../src/lib/ui/toast";

test("global shadcn toast store pushes, deduplicates, caps, and dismisses toasts cleanly", () => {
  dismissToast();
  let snapshot: ToastItem[] = [];
  const unsubscribe = subscribeToasts((items) => {
    snapshot = items;
  });

  const id1 = toast.success("Saved settings", { id: "t1" });
  assert.equal(id1, "t1");
  assert.equal(snapshot.length, 1);
  assert.equal(snapshot[0]?.variant, "success");
  assert.equal(snapshot[0]?.message, "Saved settings");

  // Duplicate within dedupe window is ignored
  toast.success("Saved settings");
  assert.equal(snapshot.length, 1);

  toast.error("Failed check", { id: "t2" });
  toast.warning("Low stock", { id: "t3" });
  toast.info("Reminder", { id: "t4" });
  toast.success("Fifth", { id: "t5" });
  toast.success("Sixth", { id: "t6" });
  assert.equal(snapshot.length, 5);

  dismissToast("t6");
  assert.equal(snapshot.some((item) => item.id === "t6"), false);

  dismissToast();
  assert.equal(snapshot.length, 0);
  unsubscribe();
});

test("root layout mounts global Toaster with URL flash bridge and feedback components use toast", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /import \{ Toaster \} from "@\/components\/ui\/toaster";/);
  assert.match(layout, /<Toaster \/>/);

  const toaster = readFileSync("src/components/ui/toaster.tsx", "utf8");
  assert.match(toaster, /FlashToastListener/);
  assert.match(toaster, /window\.history\.replaceState/);
  assert.match(toaster, /data-shadcn-toaster="true"/);

  for (const path of [
    "src/components/super-admin/sms-gateway-studio.tsx",
    "src/components/super-admin/messaging-provider-panel.tsx",
    "src/components/messaging/auto-sms-panel.tsx",
    "src/components/clinical/doctor-visiting-fee-card.tsx",
    "src/components/clinical/clinical-flash.tsx",
    "src/components/rbac/rbac-workspace.tsx",
    "src/components/payments/payment-gateways-manager.tsx",
    "src/components/navigation/public-navbar-editor.tsx",
    "src/components/cms/website-customizer-workspace.tsx",
  ]) {
    const src = readFileSync(path, "utf8");
    assert.match(src, /@\/lib\/ui\/toast/, `${path} must use the global shadcn toast system`);
  }
});
