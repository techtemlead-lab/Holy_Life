"use client";

import { useState } from "react";
import { Video } from "lucide-react";
import { SlotPicker } from "@/components/appointments/appointment-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import type {
  AppointmentSlot,
  ConsultationModeValue,
  OfflineChamberSession,
} from "@/lib/appointments/availability";
import { formatDisplayTime } from "@/lib/appointments/time";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { uiText } from "@/lib/i18n/dictionary";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "h-10 w-full rounded-lg border border-[#D7D2C5] bg-white px-3 text-sm font-medium text-[#111A18] placeholder:text-[#86928D] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export function BookingModeForm({
  doctorId,
  date,
  initialMode,
  offlineSessions,
  onlineSlots,
  nextSerial,
  location,
  roomLabel,
  locale,
  patientName,
  patientPhone,
  patientEmail,
}: {
  doctorId: string;
  date: string;
  initialMode: ConsultationModeValue;
  offlineSessions: OfflineChamberSession[];
  onlineSlots: AppointmentSlot[];
  nextSerial: number;
  location: string | null;
  roomLabel: string | null;
  locale: Locale;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
}) {
  const numberLocale = intlLocale(locale);
  const [mode, setMode] = useState<ConsultationModeValue>(initialMode);
  const [selectedChamberStart, setSelectedChamberStart] = useState<string>(
    offlineSessions.find((session) => session.remaining > 0)?.startTime ??
      offlineSessions[0]?.startTime ??
      "",
  );

  const openOnlineSlots = onlineSlots.filter((slot) => slot.available > 0);
  const activeChamber =
    offlineSessions.find((session) => session.startTime === selectedChamberStart) ??
    offlineSessions[0] ??
    null;
  const canSubmitOffline = Boolean(activeChamber && activeChamber.remaining > 0);
  const canSubmitOnline = openOnlineSlots.length > 0;
  const canSubmit = mode === "OFFLINE" ? canSubmitOffline : canSubmitOnline;
  const isBn = locale === "bn";

  return (
    <form action="/api/appointments/book" className="appointment-booking-form space-y-6" method="post">
      <input name="doctorId" type="hidden" value={doctorId} />
      <input name="date" type="hidden" value={date} />
      <input name="consultationMode" type="hidden" value={mode} />

      <div className="space-y-2.5">
        <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
          {isBn ? "সাক্ষাতের ধরন বেছে নিন (অফলাইন / অনলাইন)" : "Consultation mode"}
        </span>
        <div
          aria-label={isBn ? "সাক্ষাতের ধরন" : "Consultation mode"}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          role="radiogroup"
        >
          <button
            aria-checked={mode === "OFFLINE"}
            className={cn(
              "flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition",
              mode === "OFFLINE"
                ? "border-[#0C2E28] bg-[#F7F5EF] ring-1 ring-[#0C2E28]/15 dark:border-teal-400 dark:bg-teal-950/30"
                : "border-[#E3DFD4] bg-white hover:border-[#0D9488]/60 dark:border-slate-800 dark:bg-card",
            )}
            onClick={() => setMode("OFFLINE")}
            role="radio"
            type="button"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111A18] dark:text-white">
                <Icon name="home" size={16} />
                {isBn ? "অফলাইন (চেম্বার ভিজিট)" : "Offline (In-Person Chamber)"}
              </span>
              <Badge
                className={
                  offlineSessions.some((s) => s.remaining > 0)
                    ? "border-[#CFE2DC] bg-white font-mono text-[10.5px] text-[#0C2E28]"
                    : "text-[10.5px]"
                }
                variant="outline"
              >
                {offlineSessions.some((s) => s.remaining > 0)
                  ? `${isBn ? "সিরিয়াল" : "Serial"} #${nextSerial}`
                  : isBn
                    ? "বন্ধ"
                    : "Closed"}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-[#5B6A65] dark:text-slate-400">
              {isBn
                ? "চেম্বারে এসে দেখাবেন। বুকিংয়ের ক্রম অনুযায়ী সিরিয়াল নম্বর পাবেন।"
                : "Visit the doctor's chamber in person. Queue serial is assigned automatically."}
            </p>
          </button>

          <button
            aria-checked={mode === "ONLINE"}
            className={cn(
              "flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition",
              mode === "ONLINE"
                ? "border-[#0C2E28] bg-[#F7F5EF] ring-1 ring-[#0C2E28]/15 dark:border-teal-400 dark:bg-teal-950/30"
                : "border-[#E3DFD4] bg-white hover:border-[#0D9488]/60 dark:border-slate-800 dark:bg-card",
            )}
            onClick={() => setMode("ONLINE")}
            role="radio"
            type="button"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#111A18] dark:text-white">
                <Video className="size-4 shrink-0 text-[#0D9488]" />
                {isBn ? "অনলাইন (ভিডিও কনসালটেশন)" : "Online (Zoom / Google Meet)"}
              </span>
              <Badge
                className={
                  openOnlineSlots.length > 0
                    ? "border-[#CFE2DC] bg-white font-mono text-[10.5px] text-[#0C2E28]"
                    : "text-[10.5px]"
                }
                variant="outline"
              >
                {openOnlineSlots.length > 0
                  ? `${openOnlineSlots.length} ${isBn ? "স্লট" : openOnlineSlots.length === 1 ? "slot" : "slots"}`
                  : isBn
                    ? "নেই"
                    : "Unavailable"}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-[#5B6A65] dark:text-slate-400">
              {isBn
                ? "ডাক্তারের অনলাইন সময় থেকে স্লট বেছে নিন। Zoom / Google Meet লিংক ড্যাশবোর্ডে পাবেন।"
                : "Pick an available online slot. Your doctor shares a Zoom or Google Meet link."}
            </p>
          </button>
        </div>
      </div>

      {mode === "OFFLINE" ? (
        <div className="space-y-3" data-mode="OFFLINE">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
              {isBn ? "চেম্বার ও সিরিয়াল তথ্য" : "Chamber schedule"}
            </span>
          </div>

          {offlineSessions.length ? (
            <>
              {offlineSessions.length === 1 && activeChamber ? (
                <>
                  <input name="startTime" type="hidden" value={activeChamber.startTime} />
                  <Card className="border-[#CFE2DC] bg-[#F3F8F6] p-4 shadow-none dark:border-teal-900/50 dark:bg-teal-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0D9488]">
                            {isBn ? "চেম্বার সময়" : "Chamber hours"}
                          </span>
                          <Badge
                            className="border-[#CFE2DC] bg-white font-mono text-[11px] text-[#0C2E28]"
                            variant="outline"
                          >
                            {formatDisplayTime(activeChamber.startTime, numberLocale)} –{" "}
                            {formatDisplayTime(activeChamber.endTime, numberLocale)}
                          </Badge>
                        </div>
                        <p className="text-sm font-semibold text-[#111A18] dark:text-white">
                          {[location ?? "Holy Life Clinic", roomLabel].filter(Boolean).join(" · ")}
                        </p>
                        <p className="text-xs text-[#5B6A65] dark:text-slate-400">
                          {isBn
                            ? "আলাদা সময় বেছে নিতে হয় না — বুকিংয়ের ক্রম অনুযায়ী সিরিয়াল নির্ধারিত হয়।"
                            : "No time slot needed — queue numbers are assigned in booking order."}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#CFE2DC] bg-white px-4 py-2 text-center dark:border-teal-800 dark:bg-slate-900">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#7A8782]">
                          {isBn ? "আপনার সিরিয়াল" : "Queue serial"}
                        </span>
                        <strong className="font-[family-name:var(--font-editorial),Georgia,serif] text-2xl font-medium text-[#0C2E28] dark:text-teal-300">
                          #{nextSerial}
                        </strong>
                      </div>
                    </div>
                  </Card>
                </>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#5B6A65] dark:text-slate-400">
                    {isBn
                      ? "ডাক্তারের একাধিক চেম্বার সেশন রয়েছে — একটি সেশন বেছে নিন:"
                      : "Select a chamber session (queue serial is assigned automatically):"}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {offlineSessions.map((chamber) => {
                      const isSelected = chamber.startTime === selectedChamberStart;
                      const isFull = chamber.remaining <= 0;
                      return (
                        <label
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition",
                            isFull
                              ? "cursor-not-allowed border-[#ECE8DE] bg-[#FAF9F5]/60 opacity-60"
                              : isSelected
                                ? "border-[#0C2E28] bg-[#F7F5EF] ring-1 ring-[#0C2E28]/15 dark:border-teal-400 dark:bg-teal-950/30"
                                : "border-[#E3DFD4] bg-white hover:border-[#0D9488]/60 dark:border-slate-800 dark:bg-card",
                          )}
                          key={chamber.startTime}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              checked={isSelected}
                              disabled={isFull}
                              name="startTime"
                              onChange={() => setSelectedChamberStart(chamber.startTime)}
                              required
                              type="radio"
                              value={chamber.startTime}
                            />
                            <div>
                              <strong className="block text-sm font-semibold tabular-nums text-[#111A18] dark:text-white">
                                {formatDisplayTime(chamber.startTime, numberLocale)} –{" "}
                                {formatDisplayTime(chamber.endTime, numberLocale)}
                              </strong>
                              <span className="text-xs text-[#5B6A65] dark:text-slate-400">
                                {isFull
                                  ? isBn
                                    ? "চেম্বার পূর্ণ"
                                    : "Session full"
                                  : isBn
                                    ? `${chamber.remaining} আসন বাকি`
                                    : `${chamber.remaining} spots left`}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <Alert className="border-[#E3DFD4] bg-[#FAF9F5] dark:border-slate-800 dark:bg-slate-900/40">
              <AlertDescription className="col-span-full flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5E59] dark:text-slate-300">
                <span>
                  {isBn
                    ? "এই তারিখে ডাক্তারের কোনো অফলাইন চেম্বার সেশন নেই। অনুগ্রহ করে অন্য তারিখ দেখুন অথবা অনলাইন ভিডিও কনসালটেশন বেছে নিন।"
                    : "No offline chamber session is open on this date. Pick another date or switch to Online Video."}
                </span>
                {canSubmitOnline ? (
                  <button
                    className="cursor-pointer font-semibold text-[#0D9488] underline"
                    onClick={() => setMode("ONLINE")}
                    type="button"
                  >
                    {isBn ? "অনলাইনে দেখুন" : "Switch to Online"}
                  </button>
                ) : null}
              </AlertDescription>
            </Alert>
          )}
        </div>
      ) : (
        <div className="space-y-3" data-mode="ONLINE">
          <div className="space-y-2">
            <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
              {uiText(locale, "appointment.availableTime")}
            </span>
            <SlotPicker locale={locale} slots={onlineSlots} />
          </div>
          <Alert className="border-[#E3DFD4] bg-[#FAF9F5] dark:border-slate-800 dark:bg-slate-900/40">
            <AlertDescription className="col-span-full text-xs text-[#5B6A65] dark:text-slate-400">
              {isBn
                ? "ডাক্তার তাঁর নির্ধারিত অনলাইন সময় অনুযায়ী স্লট দেখিয়েছেন। বুকিংয়ের পর ড্যাশবোর্ডে Zoom বা Google Meet লিংক যুক্ত করা হবে।"
                : "Available slots are set by the doctor for online consultations. Once confirmed, your doctor shares a Zoom or Google Meet link."}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 border-t border-[#ECE8DE] pt-5 sm:grid-cols-2 dark:border-slate-800">
        <label className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {uiText(locale, "appointment.patientName")}
          </span>
          <input className={FIELD_CLASS} defaultValue={patientName} maxLength={100} name="patientName" required />
        </label>
        <label className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {uiText(locale, "appointment.mobileNumber")}
          </span>
          <input
            className={FIELD_CLASS}
            defaultValue={patientPhone}
            inputMode="tel"
            maxLength={20}
            name="patientPhone"
            placeholder="01XXXXXXXXX"
            required
          />
        </label>
        <label className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {uiText(locale, "appointment.email")}
          </span>
          <input className={FIELD_CLASS} defaultValue={patientEmail} maxLength={254} name="patientEmail" type="email" />
        </label>
        <label className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
            {uiText(locale, "appointment.service")}
          </span>
          <select className={FIELD_CLASS} defaultValue="Consultation" name="serviceType">
            <option value="Consultation">{uiText(locale, "appointment.serviceConsultation")}</option>
            <option value="Follow-up">{uiText(locale, "appointment.serviceFollowUp")}</option>
            <option value="Nutrition consultation">{uiText(locale, "appointment.serviceNutrition")}</option>
            <option value="Fitness assessment">{uiText(locale, "appointment.serviceFitness")}</option>
          </select>
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5B6A65] dark:text-slate-400">
          {uiText(locale, "appointment.reason")}
        </span>
        <textarea
          className="w-full rounded-lg border border-[#D7D2C5] bg-white px-3 py-2.5 text-sm font-medium text-[#111A18] placeholder:text-[#86928D] focus:border-[#0C2E28] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          maxLength={1000}
          name="reason"
          placeholder={uiText(locale, "appointment.reasonPlaceholder")}
          rows={3}
        />
      </label>

      <button
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl text-sm font-semibold !text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
        disabled={!canSubmit}
        style={{ color: "#ffffff", backgroundColor: canSubmit ? "#0D9488" : "#94a3b8" }}
        type="submit"
      >
        {mode === "OFFLINE"
          ? isBn
            ? `অফলাইন সিরিয়াল #${nextSerial} বুক করুন`
            : `Book Offline Serial #${nextSerial}`
          : uiText(locale, "appointment.request")}
      </button>
      <p className="sr-only">{uiText(locale, "appointment.pendingNote")}</p>
    </form>
  );
}
