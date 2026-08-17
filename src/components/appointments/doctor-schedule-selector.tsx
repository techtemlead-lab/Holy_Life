"use client";

import { useEffect, useState, useTransition } from "react";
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
  const [value, setValue] = useState(selectedDoctorId);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setValue(selectedDoctorId);
  }, [selectedDoctorId]);

  function changeDoctor(nextDoctorId: string) {
    setValue(nextDoctorId);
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
        disabled={isPending || doctors.length === 0}
        onChange={(event) => changeDoctor(event.currentTarget.value)}
        value={value}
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
