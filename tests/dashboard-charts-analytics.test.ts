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
  assert.match(superAdminPage, /title="Super Admin Dashboard"/);
  assert.match(superAdminPage, /Doctors &amp; schedules|Doctors & schedules/);
  assert.match(superAdminPage, /E-commerce products &amp; orders|E-commerce products & orders/);

  const earningsModule = read("src/lib/dashboard/earnings.ts");
  assert.match(earningsModule, /export async function getDoctorEarningsSummary/);
  assert.match(earningsModule, /export async function getPlatformEarningsSummary/);

  const memberPage = read("src/app/dashboard/page.tsx");
  assert.match(memberPage, /DashboardFlowChart/);
  assert.match(memberPage, /DashboardBarChart/);
  assert.match(memberPage, /DashboardAreaChart/);
  assert.match(memberPage, /DashboardDonutChart/);
});
