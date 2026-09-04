"use client";

import { useEffect, useId, useRef, useState } from "react";

export function DoctorImageField({ currentImageUrl, doctorName }: { currentImageUrl: string | null; doctorName: string }) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const safeCurrentImageUrl = currentImageUrl?.startsWith("/api/doctors/") ? currentImageUrl : null;
  const [previewUrl, setPreviewUrl] = useState<string | null>(safeCurrentImageUrl);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  function chooseFile(file: File | null) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setPreviewUrl(removeImage ? null : safeCurrentImageUrl);
      setSelectedName(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;
    setPreviewUrl(objectUrl);
    setSelectedName(file.name);
    setRemoveImage(false);
  }

  function toggleRemove(checked: boolean) {
    setRemoveImage(checked);
    if (checked) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setSelectedName(null);
      setPreviewUrl(null);
    } else {
      setPreviewUrl(safeCurrentImageUrl);
    }
  }

  const initials = doctorName.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "DR";

  return (
    <div className="form-field doctor-image-field">
      <span>Profile photo</span>
      <div className="doctor-image-upload">
        <div className="doctor-image-preview" aria-label={`${doctorName} profile photo preview`}>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={`${doctorName} profile preview`} src={previewUrl} />
          ) : <span>{initials}</span>}
        </div>
        <div className="doctor-image-upload-copy">
          <label className="form-field doctor-image-url-field">
            <span>Profile photo URL (optional)</span>
            <input name="profileImageUrl" placeholder="https://..." type="text" />
            <small>Use a public HTTPS JPG, PNG, or WEBP URL. Holy Life downloads and stores the image securely.</small>
          </label>
          <span className="doctor-image-source-divider">or</span>
          <label className="ui-button ui-button-secondary doctor-image-choose" htmlFor={inputId}>
            {safeCurrentImageUrl ? "Upload replacement photo" : "Choose photo from gallery"}
          </label>
          <input
            accept="image/jpeg,image/png,image/webp"
            id={inputId}
            name="profileImage"
            onChange={(event) => chooseFile(event.currentTarget.files?.[0] ?? null)}
            ref={fileInputRef}
            type="file"
          />
          <small>{selectedName ?? "JPG, PNG or WEBP · Max 2 MB · Use URL or upload, not both · Stored securely in the Holy Life database"}</small>
          {safeCurrentImageUrl ? (
            <label className="doctor-image-remove">
              <input checked={removeImage} name="removeProfileImage" onChange={(event) => toggleRemove(event.currentTarget.checked)} type="checkbox" />
              <span>Remove current photo</span>
            </label>
          ) : null}
        </div>
      </div>
    </div>
  );
}
