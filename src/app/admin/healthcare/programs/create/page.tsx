import { ProgramCreateStudio } from "@/components/programs/program-create-studio";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { hasBroadWellnessScope } from "@/lib/wellness/operations";

export const dynamic = "force-dynamic";

export default async function CreateProgramPage() {
  const session = await requirePermission(
    "healthcare.wellness.program.manage",
    "/admin/healthcare/programs/create",
  );
  const canAssignAny = hasBroadWellnessScope(session.user, "healthcare.wellness.program.manage");

  const coaches = canAssignAny
    ? await db.user.findMany({
        where: {
          status: "ACTIVE",
          OR: [
            { doctorProfile: { isNot: null } },
            {
              roles: {
                some: {
                  role: {
                    permissions: {
                      some: {
                        allowed: true,
                        permission: { key: "healthcare.wellness.program.manage" },
                      },
                    },
                  },
                },
              },
            },
          ],
        },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
        take: 100,
      })
    : [{ id: session.user.id, name: session.user.name, email: session.user.email }];

  return (
    <div className="admin-page">
      <ProgramCreateStudio
        coaches={coaches}
        defaultCoachId={
          coaches.some((c) => c.id === session.user.id)
            ? session.user.id
            : coaches[0]?.id ?? ""
        }
      />
    </div>
  );
}
