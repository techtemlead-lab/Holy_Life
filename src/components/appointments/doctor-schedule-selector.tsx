"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

type DoctorOption = {
  id: string;
  label: string;
};

export function DoctorScheduleSelector({
  doctors,
  selectedDoctorId,
}: {
  doctors: DoctorOption[];
  selectedDoctorId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function changeDoctor(nextDoctorId: string) {
    if (!nextDoctorId || nextDoctorId === selectedDoctorId) return;

    startTransition(() => {
      router.replace(`/admin/healthcare/schedules?doctorId=${encodeURIComponent(nextDoctorId)}`, {
        scroll: false,
      });
    });
  }

  return (
    <div className="schedule-doctor-select-control">
      <select
        aria-label="Doctor"
        defaultValue={selectedDoctorId}
        disabled={isPending || doctors.length === 0}
        onChange={(event) => changeDoctor(event.currentTarget.value)}
      >
        {doctors.map((doctor) => (
          <option key={doctor.id} value={doctor.id}>
            {doctor.label}
          </option>
        ))}
      </select>
      <span aria-live="polite" className="schedule-doctor-select-state">
        {isPending ? "Loading schedule…" : "Changes open automatically"}
      </span>
    </div>
  );
}
