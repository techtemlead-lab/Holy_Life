import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("dashboard-charts UI kit exports FlowChart, BarChart, AreaChart, and DonutChart", () => {
  const charts = read("src/components/ui/dashboard-charts.tsx");
  assert.match(charts, /^"use client";/);
  assert.match(charts, /export function DashboardFlowChart/);
  assert.match(charts, /export function DashboardBarChart/);
  assert.match(charts, /export function DashboardAreaChart/);
  assert.match(charts, /export function DashboardDonutChart/);
  assert.match(charts, /role="img"/);
});

test("Doctor/Admin, Super Admin, and Patient dashboards render live flow, bar, and donut/area analytics", () => {
  const adminPage = read("src/app/admin/page.tsx");
  assert.match(adminPage, /DashboardFlowChart/);
  assert.match(adminPage, /DashboardBarChart/);
  assert.match(adminPage, /DashboardDonutChart/);
  assert.match(adminPage, /Clinical care flow/);
  assert.match(adminPage, /getDoctorEarningsSummary/);
  assert.match(adminPage, /Total earned \(verified\)/);
  assert.match(adminPage, /Earnings & fee schedule/);

  const superAdminPage = read("src/app/super-admin/page.tsx");
  assert.match(superAdminPage, /DashboardFlowChart/);
  assert.match(superAdminPage, /DashboardBarChart/);
  assert.match(superAdminPage, /DashboardDonutChart/);
  assert.match(superAdminPage, /DashboardAreaChart/);
  assert.match(superAdminPage, /Platform operations flow/);
  assert.match(superAdminPage, /getPlatformEarningsSummary/);
  assert.match(superAdminPage, /Owner earnings &amp; revenue command/);
  assert.match(superAdminPage, /Doctor-wise earnings/);

  const earningsModule = read("src/lib/dashboard/earnings.ts");
  assert.match(earningsModule, /export async function getDoctorEarningsSummary/);
  assert.match(earningsModule, /export async function getPlatformEarningsSummary/);

  const memberPage = read("src/app/dashboard/page.tsx");
  assert.match(memberPage, /DashboardFlowChart/);
  assert.match(memberPage, /DashboardBarChart/);
  assert.match(memberPage, /DashboardAreaChart/);
  assert.match(memberPage, /DashboardDonutChart/);
});
