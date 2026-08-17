"use client";

import { useRef } from "react";

type DepartmentEditDialogProps = {
  department: {
    id: string;
    name: string;
    nameBn: string | null;
    code: string;
    slug: string;
    description: string | null;
    descriptionBn: string | null;
    displayOrder: number;
  };
};

export function DepartmentEditDialog({ department }: DepartmentEditDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `department-edit-title-${department.id}`;

  function openDialog() {
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="table-action-link department-edit-trigger"
        onClick={openDialog}
        type="button"
      >
        Edit
      </button>

      <dialog
        aria-labelledby={titleId}
        className="department-edit-dialog"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
        ref={dialogRef}
      >
        <div
          className="department-edit-dialog-card"
          onClick={(event) => event.stopPropagation()}
        >
          <header className="department-edit-dialog-header">
            <div>
              <span className="department-edit-dialog-kicker">Medical department</span>
              <h2 id={titleId}>Edit {department.name}</h2>
              <p>Update the department details without expanding or shifting the directory table.</p>
            </div>
            <button
              aria-label="Close edit department dialog"
              className="ui-button ui-button-quiet department-edit-dialog-close"
              onClick={closeDialog}
              type="button"
            >
              Close
            </button>
          </header>

          <form
            action={`/api/admin/healthcare/departments/${department.id}`}
            className="admin-form-stack department-edit-form"
            method="post"
          >
            <div className="department-edit-form-grid">
              <label className="form-field">
                <span>Name (English)</span>
                <input defaultValue={department.name} maxLength={100} name="name" required />
              </label>

              <label className="form-field">
                <span>নাম (বাংলা)</span>
                <input defaultValue={department.nameBn ?? ""} maxLength={100} name="nameBn" />
              </label>

              <label className="form-field">
                <span>Code</span>
                <input defaultValue={department.code} maxLength={40} name="code" required />
              </label>

              <label className="form-field">
                <span>Public slug</span>
                <input defaultValue={department.slug} maxLength={80} name="slug" required />
              </label>

              <label className="form-field department-edit-form-wide">
                <span>Description (English)</span>
                <textarea
                  defaultValue={department.description ?? ""}
                  maxLength={500}
                  name="description"
                  rows={4}
                />
              </label>

              <label className="form-field department-edit-form-wide">
                <span>বিবরণ (বাংলা)</span>
                <textarea
                  defaultValue={department.descriptionBn ?? ""}
                  maxLength={500}
                  name="descriptionBn"
                  rows={4}
                />
              </label>

              <label className="form-field">
                <span>Display order</span>
                <input
                  defaultValue={department.displayOrder}
                  min={0}
                  name="displayOrder"
                  type="number"
                />
              </label>
            </div>

            <footer className="department-edit-dialog-actions">
              <button className="ui-button ui-button-quiet" onClick={closeDialog} type="button">
                Cancel
              </button>
              <button className="ui-button ui-button-primary" type="submit">
                Save changes
              </button>
            </footer>
          </form>
        </div>
      </dialog>
    </>
  );
}
