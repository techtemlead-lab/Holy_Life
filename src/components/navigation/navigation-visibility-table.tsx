import { StatusBadge } from "@/components/ui/panel-ui";
import type { ConfigurableNavigationSurface } from "@/lib/navigation/runtime";

export type VisibilityRow = { label: string; href: string; depth?: number };

export function NavigationVisibilityTable({
  surface,
  rows,
  hidden,
}: {
  surface: ConfigurableNavigationSurface;
  rows: VisibilityRow[];
  hidden: ReadonlySet<string>;
}) {
  return (
    <div className="data-table-wrap navigation-control-table">
      <table className="data-table">
        <thead><tr><th>Item</th><th>Path</th><th>Visibility</th><th>Action</th></tr></thead>
        <tbody>
          {rows.map((row) => {
            const visible = !hidden.has(row.href);
            const protectedEntry = row.href === "/" || row.href === "/dashboard" || row.href === "/admin";
            return (
              <tr key={`${surface}:${row.href}`}>
                <td><strong style={{ paddingInlineStart: `${Math.min(row.depth ?? 0, 3) * 14}px` }}>{row.label}</strong></td>
                <td><code>{row.href}</code></td>
                <td><StatusBadge tone={visible ? "success" : "neutral"}>{visible ? "VISIBLE" : "HIDDEN"}</StatusBadge></td>
                <td>
                  {protectedEntry ? <span className="muted-copy">Required</span> : (
                    <form action="/api/super-admin/navigation/visibility" method="post">
                      <input name="surface" type="hidden" value={surface} />
                      <input name="href" type="hidden" value={row.href} />
                      <input name="visible" type="hidden" value={visible ? "false" : "true"} />
                      <input name="returnTo" type="hidden" value={surface === "USER_DASHBOARD" ? "/super-admin/control/dashboard" : surface === "ADMIN_PANEL" ? "/super-admin/control/admin-panel" : "/super-admin/control/public-site"} />
                      <button className={`ui-button ${visible ? "ui-button-quiet" : "ui-button-secondary"}`} type="submit">{visible ? "Hide" : "Show"}</button>
                    </form>
                  )}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 ? <tr><td colSpan={4}>No configurable navigation items found.</td></tr> : null}
        </tbody>
      </table>
    </div>
  );
}
