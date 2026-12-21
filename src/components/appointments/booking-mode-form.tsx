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
    <form action="/api/appointments/book" className="appointment-booking-form space-y-5" method="post">
      <input name="doctorId" type="hidden" value={doctorId} />
      <input name="date" type="hidden" value={date} />
      <input name="consultationMode" type="hidden" value={mode} />

      <div className="space-y-2.5">
        <span className="block text-sm font-semibold text-foreground">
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
              "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all",
              mode === "OFFLINE"
                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                : "border-border bg-card hover:border-zinc-400",
            )}
            onClick={() => setMode("OFFLINE")}
            role="radio"
            type="button"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icon name="home" size={16} />
                {isBn ? "অফলাইন (চেম্বার ভিজিট)" : "Offline (In-Person Chamber)"}
              </span>
              <Badge variant={offlineSessions.some((s) => s.remaining > 0) ? "secondary" : "outline"}>
                {offlineSessions.some((s) => s.remaining > 0)
                  ? `${isBn ? "সিরিয়াল" : "Serial"} #${nextSerial}`
                  : isBn
                    ? "বন্ধ"
                    : "Closed"}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "চেম্বারে এসে দেখাবেন। সময় নির্বাচন করতে হবে না — বুকিংয়ের ক্রম অনুযায়ী সিরিয়াল পাবেন।"
                : "Visit doctor's chamber in person. No time slot needed — queue serial is assigned automatically."}
            </p>
          </button>

          <button
            aria-checked={mode === "ONLINE"}
            className={cn(
              "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-all",
              mode === "ONLINE"
                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                : "border-border bg-card hover:border-zinc-400",
            )}
            onClick={() => setMode("ONLINE")}
            role="radio"
            type="button"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Video className="size-4 shrink-0" />
                {isBn ? "অনলাইন (ভিডিও কনসালটেশন)" : "Online (Zoom / Google Meet)"}
              </span>
              <Badge variant={openOnlineSlots.length > 0 ? "secondary" : "outline"}>
                {openOnlineSlots.length > 0
                  ? `${openOnlineSlots.length} ${isBn ? "স্লট" : openOnlineSlots.length === 1 ? "slot" : "slots"}`
                  : isBn
                    ? "নেই"
                    : "Unavailable"}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "ডাক্তারের নির্ধারিত অনলাইন সময় থেকে স্লট বেছে নিন। ডাক্তার Zoom / Google Meet লিংক দেবেন।"
                : "Pick from doctor's available online slots. Your doctor will share a Zoom or Google Meet link."}
            </p>
          </button>
        </div>
      </div>

      {mode === "OFFLINE" ? (
        <div className="space-y-3" data-mode="OFFLINE">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              {isBn ? "চেম্বার ও সিরিয়াল তথ্য" : "Chamber schedule & queue serial"}
            </span>
            {offlineSessions.length ? (
              <Badge variant="default">
                {isBn ? `সম্ভাব্য সিরিয়াল: #${nextSerial}` : `Next serial: #${nextSerial}`}
              </Badge>
            ) : null}
          </div>

          {offlineSessions.length ? (
            <>
              {offlineSessions.length === 1 && activeChamber ? (
                <>
                  <input name="startTime" type="hidden" value={activeChamber.startTime} />
                  <Card className="border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                            {isBn ? "চেম্বার সময়" : "Chamber hours"}
                          </span>
                          <Badge variant="secondary">
                            {formatDisplayTime(activeChamber.startTime, numberLocale)} –{" "}
                            {formatDisplayTime(activeChamber.endTime, numberLocale)}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {[location ?? "Holy Life Clinic", roomLabel].filter(Boolean).join(" · ")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isBn
                            ? `অফলাইন বুকিংয়ে আলাদা সময় বেছে নিতে হয় না। আগে বুক করলে ১নং, পরের জন ২নং—এভাবে সিরিয়াল নির্ধারিত হয় (এই মুহূর্তে সিরিয়াল #${nextSerial})।`
                            : `No individual time selection required. Serial numbers are assigned in booking order (1st gets #1, 2nd gets #2 — next serial is #${nextSerial}).`}
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-center dark:border-emerald-800 dark:bg-zinc-900">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {isBn ? "আপনার সিরিয়াল" : "Queue serial"}
                        </span>
                        <strong className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                          #{nextSerial}
                        </strong>
                      </div>
                    </div>
                  </Card>
                </>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-muted-foreground">
                    {isBn
                      ? "ডাক্তারের একাধিক চেম্বার সেশন রয়েছে — একটি সেশন বেছে নিন (ব্যক্তিগত সময় নয়):"
                      : "This doctor has multiple chamber sessions — select a session (serial assigned automatically):"}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {offlineSessions.map((chamber) => {
                      const isSelected = chamber.startTime === selectedChamberStart;
                      const isFull = chamber.remaining <= 0;
                      return (
                        <label
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-all",
                            isFull
                              ? "cursor-not-allowed border-border/60 bg-muted/40 opacity-60"
                              : isSelected
                                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                                : "border-border bg-card hover:border-zinc-400",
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
                              <strong className="block text-sm font-semibold text-foreground">
                                {formatDisplayTime(chamber.startTime, numberLocale)} –{" "}
                                {formatDisplayTime(chamber.endTime, numberLocale)}
                              </strong>
                              <span className="text-xs text-muted-foreground">
                                {isFull
                                  ? isBn
                                    ? "চেম্বার পূর্ণ"
                                    : "Session full"
                                  : isBn
                                    ? `সিরিয়াল #${nextSerial} · ${chamber.remaining} আসন বাকি`
                                    : `Serial #${nextSerial} · ${chamber.remaining} spots left`}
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
            <Alert>
              <AlertDescription className="col-span-full flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isBn
                    ? "এই তারিখে ডাক্তারের কোনো অফলাইন চেম্বার সেশন নেই। অনুগ্রহ করে অন্য তারিখ দেখুন অথবা অনলাইন ভিডিও কনসালটেশন বেছে নিন।"
                    : "No offline chamber session is open on this date. Pick another date or switch to Online Video."}
                </span>
                {canSubmitOnline ? (
                  <button
                    className="font-semibold text-primary underline"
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
          <div className="form-field">
            <span>{uiText(locale, "appointment.availableTime")}</span>
            <SlotPicker locale={locale} slots={onlineSlots} />
          </div>
          <Alert>
            <AlertDescription className="col-span-full text-xs text-muted-foreground">
              {isBn
                ? "ডাক্তার তাঁর নির্ধারিত অনলাইন সময় অনুযায়ী স্লট দেখানো হয়েছে। বুকিংয়ের পর ডাক্তার প্রয়োজনে সময় পরিবর্তন করতে পারবেন এবং ড্যাশবোর্ডে Zoom বা Google Meet লিংক যুক্ত করবেন।"
                : "Available slots are set by the doctor for online consultations. Once confirmed, your doctor will share a Zoom or Google Meet link (and may adjust your slot time if needed)."}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <div className="appointment-form-grid">
        <label className="form-field">
          <span>{uiText(locale, "appointment.patientName")}</span>
          <input defaultValue={patientName} maxLength={100} name="patientName" required />
        </label>
        <label className="form-field">
          <span>{uiText(locale, "appointment.mobileNumber")}</span>
          <input
            defaultValue={patientPhone}
            inputMode="tel"
            maxLength={20}
            name="patientPhone"
            placeholder="01XXXXXXXXX"
            required
          />
        </label>
        <label className="form-field">
          <span>{uiText(locale, "appointment.email")}</span>
          <input defaultValue={patientEmail} maxLength={254} name="patientEmail" type="email" />
        </label>
        <label className="form-field">
          <span>{uiText(locale, "appointment.service")}</span>
          <select defaultValue="Consultation" name="serviceType">
            <option value="Consultation">{uiText(locale, "appointment.serviceConsultation")}</option>
            <option value="Follow-up">{uiText(locale, "appointment.serviceFollowUp")}</option>
            <option value="Nutrition consultation">{uiText(locale, "appointment.serviceNutrition")}</option>
            <option value="Fitness assessment">{uiText(locale, "appointment.serviceFitness")}</option>
          </select>
        </label>
      </div>
      <label className="form-field">
        <span>{uiText(locale, "appointment.reason")}</span>
        <textarea
          maxLength={1000}
          name="reason"
          placeholder={uiText(locale, "appointment.reasonPlaceholder")}
          rows={4}
        />
      </label>
      <button className="public-primary-button public-button-full" disabled={!canSubmit} type="submit">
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
