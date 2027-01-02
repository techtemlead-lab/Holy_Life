"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  Bold,
  CheckCircle2,
  GripVertical,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type {
  DoctorProfileMeta,
  DoctorWorkExperienceItem,
} from "@/lib/appointments/doctor-profile-meta";

function applyFormatting(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  setValue: (next: string) => void,
  kind: "bold" | "italic" | "ul" | "ol" | "link",
) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? currentValue.length;
  const end = textarea.selectionEnd ?? currentValue.length;
  const selected = currentValue.slice(start, end);

  let replacement = "";
  if (kind === "bold") replacement = `**${selected || "text"}**`;
  else if (kind === "italic") replacement = `*${selected || "text"}*`;
  else if (kind === "ul") {
    const lines = (selected || "Point").split("\n");
    replacement = lines.map((line) => (line.startsWith("- ") ? line : `- ${line}`)).join("\n");
  } else if (kind === "ol") {
    const lines = (selected || "Item").split("\n");
    replacement = lines.map((line, idx) => `${idx + 1}. ${line.replace(/^\d+\.\s*/, "")}`).join("\n");
  } else if (kind === "link") {
    replacement = `[${selected || "Link text"}](https://)`;
  }

  const next = `${currentValue.slice(0, start)}${replacement}${currentValue.slice(end)}`;
  setValue(next.slice(0, 3000));
  window.requestAnimationFrame(() => {
    textarea.focus();
    const cursor = start + replacement.length;
    textarea.setSelectionRange(cursor, cursor);
  });
}

function ChipEditor({
  label,
  items,
  placeholder,
  addLabel,
  onAdd,
  onRemove,
}: {
  label: string;
  items: string[];
  placeholder: string;
  addLabel: string;
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function commit() {
    const cleaned = draft.trim().replace(/\s+/g, " ");
    if (cleaned) onAdd(cleaned);
    setDraft("");
    setAdding(false);
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-[13px] font-semibold text-foreground">{label}</span>
      <div className="doctor-chip-input-box flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
        {items.map((item) => (
          <span
            className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-secondary/55 px-2.5 py-0.5 text-[12.5px] font-medium text-foreground"
            key={item}
          >
            <span>{item}</span>
            <button
              aria-label={`Remove ${item}`}
              className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-rose-600"
              onClick={() => onRemove(item)}
              type="button"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {adding ? (
          <input
            autoFocus
            className="doctor-unstyled-input h-7 w-32 rounded-full border border-emerald-500/60 bg-background px-2.5 text-[12.5px] text-foreground focus:outline-none"
            onBlur={commit}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              } else if (event.key === "Escape") {
                setDraft("");
                setAdding(false);
              }
            }}
            placeholder={placeholder}
            ref={inputRef}
            type="text"
            value={draft}
          />
        ) : (
          <button
            className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full border border-dashed border-border px-2.5 text-[12px] font-semibold text-muted-foreground transition hover:border-emerald-600/60 hover:text-emerald-700 dark:hover:text-emerald-400"
            onClick={() => setAdding(true)}
            type="button"
          >
            <Plus className="size-3" />
            {addLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function DoctorBiographyMediaSection({
  photoSlot,
  initialExperienceYears,
  initialBio,
  initialBioBn,
  initialMeta,
  submitLabel,
}: {
  photoSlot: ReactNode;
  initialExperienceYears: number;
  initialBio: string;
  initialBioBn: string;
  initialMeta: DoctorProfileMeta;
  submitLabel: string;
}) {
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const bioBnRef = useRef<HTMLTextAreaElement>(null);

  const [bio, setBio] = useState(initialBio);
  const [bioBn, setBioBn] = useState(initialBioBn);
  const [meta, setMeta] = useState<DoctorProfileMeta>(() => ({
    languages: initialMeta.languages,
    areasOfExpertise: initialMeta.areasOfExpertise,
    tagline: initialMeta.tagline,
    workExperience: initialMeta.workExperience,
  }));

  // Experience timeline inline editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expRole, setExpRole] = useState("");
  const [expInstitution, setExpInstitution] = useState("");
  const [expStartYear, setExpStartYear] = useState("");
  const [expEndYear, setExpEndYear] = useState("");
  const [expCurrent, setExpCurrent] = useState(false);

  function addChip(field: "languages" | "areasOfExpertise", value: string) {
    const maxLen = field === "languages" ? 40 : 60;
    const maxItems = field === "languages" ? 12 : 15;
    const cleaned = value.trim().slice(0, maxLen);
    if (!cleaned) return;
    setMeta((prev) => {
      if (prev[field].some((item) => item.toLowerCase() === cleaned.toLowerCase())) return prev;
      if (prev[field].length >= maxItems) return prev;
      return { ...prev, [field]: [...prev[field], cleaned] };
    });
  }

  function removeChip(field: "languages" | "areasOfExpertise", value: string) {
    setMeta((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value),
    }));
  }

  function openNewExperience() {
    setEditingId(null);
    setExpRole("");
    setExpInstitution("");
    setExpStartYear("");
    setExpEndYear("");
    setExpCurrent(false);
    setEditorOpen(true);
  }

  function openEditExperience(item: DoctorWorkExperienceItem) {
    setEditingId(item.id);
    setExpRole(item.role);
    setExpInstitution(item.institution);
    setExpStartYear(item.startYear);
    setExpEndYear(item.isCurrent ? "" : item.endYear);
    setExpCurrent(item.isCurrent);
    setEditorOpen(true);
  }

  function saveExperienceItem() {
    const role = expRole.trim();
    const institution = expInstitution.trim();
    if (!role || !institution) return;
    const nextItem: DoctorWorkExperienceItem = {
      id: editingId ?? `exp-${Date.now()}`,
      role: role.slice(0, 100),
      institution: institution.slice(0, 140),
      startYear: expStartYear.trim().slice(0, 20),
      endYear: expCurrent ? "Present" : expEndYear.trim().slice(0, 20),
      isCurrent: expCurrent,
    };

    setMeta((prev) => ({
      ...prev,
      workExperience: editingId
        ? prev.workExperience.map((item) => (item.id === editingId ? nextItem : item))
        : [...prev.workExperience, nextItem],
    }));
    setEditorOpen(false);
    setEditingId(null);
  }

  function deleteExperienceItem(id: string) {
    setMeta((prev) => ({
      ...prev,
      workExperience: prev.workExperience.filter((item) => item.id !== id),
    }));
  }

  function moveExperience(index: number, delta: -1 | 1) {
    setMeta((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.workExperience.length) return prev;
      const copy = [...prev.workExperience];
      const [moved] = copy.splice(index, 1);
      if (!moved) return prev;
      copy.splice(target, 0, moved);
      return { ...prev, workExperience: copy };
    });
  }

  return (
    <div>
      {/* Serialized metadata synced to SystemSetting on save */}
      <input name="profileMetaJson" type="hidden" value={JSON.stringify(meta)} />

      <div className="space-y-7 p-5 sm:p-6">
        {/* Top Row: Profile Photo (Left) | Experience & Profile Highlights (Right) */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)]">
          <div className="doctor-profile-photo-row doctor-form-span-6">{photoSlot}</div>

          <div className="space-y-3.5">
            <h3 className="font-[family-name:var(--font-display-stack)] text-[14.5px] font-bold text-foreground">
              Experience &amp; Profile Highlights
            </h3>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[155px_minmax(0,1fr)]">
              <label className="block space-y-1.5">
                <span className="block text-[13px] font-semibold text-foreground">
                  Years of Experience
                </span>
                <input
                  className="doctor-unstyled-input h-[42px] w-full rounded-xl border border-border bg-background px-3 text-[14.5px] font-semibold tabular-nums text-foreground transition focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  defaultValue={initialExperienceYears}
                  max={80}
                  min={0}
                  name="experienceYears"
                  type="number"
                />
              </label>

              <ChipEditor
                addLabel="Add"
                items={meta.languages}
                label="Languages Spoken"
                onAdd={(val) => addChip("languages", val)}
                onRemove={(val) => removeChip("languages", val)}
                placeholder="e.g. Hindi"
              />
            </div>

            <ChipEditor
              addLabel="Add tag"
              items={meta.areasOfExpertise}
              label="Areas of Expertise"
              onAdd={(val) => addChip("areasOfExpertise", val)}
              onRemove={(val) => removeChip("areasOfExpertise", val)}
              placeholder="e.g. Preventive Care"
            />

            <label className="block space-y-1.5">
              <span className="block text-[13px] font-semibold text-foreground">
                Short Tagline / Quote (Optional)
              </span>
              <input
                className="doctor-unstyled-input h-[42px] w-full rounded-xl border border-border bg-background px-3.5 text-[13.5px] text-foreground transition placeholder:text-muted-foreground/70 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                maxLength={220}
                onChange={(event) =>
                  setMeta((prev) => ({ ...prev, tagline: event.currentTarget.value }))
                }
                placeholder="Dedicated to compassionate, evidence-based clinical care..."
                type="text"
                value={meta.tagline}
              />
            </label>
          </div>
        </div>

        {/* Middle Row: Dual-language Biography Editors */}
        <div className="space-y-3 border-t border-border/65 pt-6">
          <h3 className="font-[family-name:var(--font-display-stack)] text-[14.5px] font-bold text-foreground">
            Biography
          </h3>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* English Bio */}
            <div className="space-y-1.5">
              <span className="block text-[13px] font-semibold text-foreground">
                Professional bio (English)
              </span>
              <div className="doctor-rich-editor-box overflow-hidden rounded-xl border border-border bg-background transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <div className="flex items-center gap-1 border-b border-border/70 bg-slate-50/70 px-2.5 py-1.5 dark:bg-slate-900/45">
                  {[
                    { icon: Bold, label: "Bold", kind: "bold" as const },
                    { icon: Italic, label: "Italic", kind: "italic" as const },
                    { icon: List, label: "Bullet list", kind: "ul" as const },
                    { icon: ListOrdered, label: "Numbered list", kind: "ol" as const },
                    { icon: Link2, label: "Insert link", kind: "link" as const },
                  ].map((tool) => (
                    <button
                      aria-label={`${tool.label} (English bio)`}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                      key={tool.kind}
                      onClick={() => applyFormatting(bioRef.current, bio, setBio, tool.kind)}
                      title={tool.label}
                      type="button"
                    >
                      <tool.icon className="size-3.5" />
                    </button>
                  ))}
                </div>
                <textarea
                  className="doctor-unstyled-input block min-h-[126px] w-full resize-y border-0 bg-transparent px-3.5 py-3 text-[14px] leading-relaxed text-foreground focus:outline-none"
                  maxLength={3000}
                  name="bio"
                  onChange={(event) => setBio(event.currentTarget.value)}
                  placeholder="Write a concise, evidence-informed clinical overview..."
                  ref={bioRef}
                  rows={5}
                  value={bio}
                />
                <div className="px-3.5 pb-2 text-right font-mono text-[11.5px] text-muted-foreground">
                  {bio.length} / 3000
                </div>
              </div>
            </div>

            {/* Bangla Bio */}
            <div className="space-y-1.5">
              <span className="block text-[13px] font-semibold text-foreground">
                পেশাগত পরিচিতি (বাংলা)
              </span>
              <div className="doctor-rich-editor-box overflow-hidden rounded-xl border border-border bg-background transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15">
                <div className="flex items-center gap-1 border-b border-border/70 bg-slate-50/70 px-2.5 py-1.5 dark:bg-slate-900/45">
                  {[
                    { icon: Bold, label: "Bold", kind: "bold" as const },
                    { icon: Italic, label: "Italic", kind: "italic" as const },
                    { icon: List, label: "Bullet list", kind: "ul" as const },
                    { icon: ListOrdered, label: "Numbered list", kind: "ol" as const },
                    { icon: Link2, label: "Insert link", kind: "link" as const },
                  ].map((tool) => (
                    <button
                      aria-label={`${tool.label} (Bangla bio)`}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                      key={tool.kind}
                      onClick={() => applyFormatting(bioBnRef.current, bioBn, setBioBn, tool.kind)}
                      title={tool.label}
                      type="button"
                    >
                      <tool.icon className="size-3.5" />
                    </button>
                  ))}
                </div>
                <textarea
                  className="doctor-unstyled-input block min-h-[126px] w-full resize-y border-0 bg-transparent px-3.5 py-3 text-[14px] leading-relaxed text-foreground focus:outline-none"
                  maxLength={3000}
                  name="bioBn"
                  onChange={(event) => setBioBn(event.currentTarget.value)}
                  placeholder="ডাক্তারের পেশাগত পরিচিতি বাংলায় লিখুন..."
                  ref={bioBnRef}
                  rows={5}
                  value={bioBn}
                />
                <div className="px-3.5 pb-2 text-right font-mono text-[11.5px] text-muted-foreground">
                  {bioBn.length} / 3000
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Work Experience & Timeline */}
        <div className="space-y-3 border-t border-border/65 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-[family-name:var(--font-display-stack)] text-[14.5px] font-bold text-foreground">
                Work Experience &amp; Timeline
              </h3>
              <p className="text-[12.5px] text-muted-foreground">
                Add past and current clinical appointments
              </p>
            </div>
            <button
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-[12.5px] font-semibold text-foreground shadow-2xs transition hover:bg-secondary"
              onClick={openNewExperience}
              type="button"
            >
              <Plus className="size-3.5" />
              Add Experience
            </button>
          </div>

          {editorOpen ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/35 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[12.5px] font-semibold text-foreground">Role / Title *</span>
                  <input
                    className="doctor-unstyled-input h-10 w-full rounded-lg border border-border bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none"
                    onChange={(event) => setExpRole(event.currentTarget.value)}
                    placeholder="e.g. Consultant Cardiologist"
                    type="text"
                    value={expRole}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12.5px] font-semibold text-foreground">
                    Hospital / Institution *
                  </span>
                  <input
                    className="doctor-unstyled-input h-10 w-full rounded-lg border border-border bg-background px-3 text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none"
                    onChange={(event) => setExpInstitution(event.currentTarget.value)}
                    placeholder="e.g. Holy Life Medical Centre, Rangpur"
                    type="text"
                    value={expInstitution}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12.5px] font-semibold text-foreground">Start Year</span>
                  <input
                    className="doctor-unstyled-input h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-[13.5px] text-foreground focus:border-emerald-600 focus:outline-none"
                    onChange={(event) => setExpStartYear(event.currentTarget.value)}
                    placeholder="2021"
                    type="text"
                    value={expStartYear}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12.5px] font-semibold text-foreground">End Year</span>
                  <input
                    className="doctor-unstyled-input h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-[13.5px] text-foreground disabled:opacity-55 focus:border-emerald-600 focus:outline-none"
                    disabled={expCurrent}
                    onChange={(event) => setExpEndYear(event.currentTarget.value)}
                    placeholder={expCurrent ? "Present" : "2024"}
                    type="text"
                    value={expCurrent ? "Present" : expEndYear}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-foreground">
                  <input
                    checked={expCurrent}
                    className="size-4 accent-emerald-700"
                    onChange={(event) => setExpCurrent(event.currentTarget.checked)}
                    type="checkbox"
                  />
                  Current position
                </label>
                <div className="flex items-center gap-2">
                  <button
                    className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-background px-3.5 text-[12.5px] font-semibold text-foreground transition hover:bg-secondary"
                    onClick={() => setEditorOpen(false)}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-[#0C2E28] px-4 text-[12.5px] font-semibold text-white transition hover:bg-[#09241F] disabled:opacity-50 dark:bg-emerald-600"
                    disabled={!expRole.trim() || !expInstitution.trim()}
                    onClick={saveExperienceItem}
                    type="button"
                  >
                    {editingId ? "Update item" : "Add to timeline"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="space-y-2.5">
            {meta.workExperience.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-secondary/20 px-4 py-6 text-center text-[13px] text-muted-foreground">
                No work experience added yet. Click <strong>+ Add Experience</strong> to build the
                doctor&apos;s clinical timeline.
              </div>
            ) : (
              meta.workExperience.map((item, idx) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background px-4 py-3 transition hover:border-border"
                  key={item.id}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      aria-label="Move item up"
                      className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 transition hover:bg-secondary hover:text-foreground disabled:opacity-40"
                      disabled={idx === 0}
                      onClick={() => moveExperience(idx, -1)}
                      title="Move up"
                      type="button"
                    >
                      <GripVertical className="size-4" />
                    </button>
                    <div className="min-w-0 space-y-0.5">
                      <strong className="block truncate text-[14px] font-semibold text-foreground">
                        {item.role}
                      </strong>
                      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
                        <span className="truncate">{item.institution}</span>
                        {item.isCurrent ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Current
                          </span>
                        ) : null}
                        {item.startYear || item.endYear ? (
                          <span className="font-mono text-[12px]">
                            {[item.startYear, item.isCurrent ? "Present" : item.endYear]
                              .filter(Boolean)
                              .join(" – ")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      aria-label={`Edit ${item.role}`}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                      onClick={() => openEditExperience(item)}
                      title="Edit"
                      type="button"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      aria-label={`Delete ${item.role}`}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      onClick={() => deleteExperienceItem(item.id)}
                      title="Delete"
                      type="button"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Card Footer Strip matching uploaded mockup */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/75 bg-slate-50/55 px-5 py-3.5 sm:px-6 dark:bg-slate-900/35">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          Auto-synced with public doctor profile page
        </span>
        <button
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[#0C2E28] px-5 text-[13.5px] font-semibold text-white shadow-xs transition hover:bg-[#09241F] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          title={submitLabel}
          type="submit"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
