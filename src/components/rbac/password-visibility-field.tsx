"use client";

import { useState } from "react";

export function PasswordVisibilityField() {
  const [visible, setVisible] = useState(false);

  return (
    <label className="rbac-form-span">
      <span>Initial password</span>
      <div className="admin-password-control">
        <input
          autoComplete="new-password"
          minLength={1}
          name="password"
          placeholder="Required only for direct mode"
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={visible ? "Hide initial password" : "Show initial password"}
          aria-pressed={visible}
          className="admin-password-toggle"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </label>
  );
}
