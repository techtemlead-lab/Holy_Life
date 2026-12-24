import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { adminNavigation, dashboardNavigation } from "@/config/navigation";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { getWebsiteNavigation } from "@/lib/cms/queries";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { flattenNavigation, setManyNavigationVisibility } from "@/lib/navigation/runtime";

const MAP = {
  HEALTHCARE: ["/appointment", "/our-expertise", "/programs", "/dashboard/healthcare", "/admin/healthcare"],
  COMMERCE: ["/shop", "/dashboard/shopping", "/admin/commerce"],
  LEARNING: ["/courses", "/dashboard/learning", "/admin/learning"],
  BLOG: ["/blog", "/admin/blog"],
} as const;

export async function POST(request: NextRequest, { params }: { params: Promise<{ department: string }> }): Promise<NextResponse> {
  const path="/super-admin/control/departments";
  try{assertSameOrigin(request);const session=await getCurrentSession();if(!session?.user.isSuperAdmin)return appRedirectWithMessage("/super-admin","error","Owner access is required.");const form=await readForm(request);const{department}=await params;if(!(department in MAP))throw new Error("Department is invalid.");const visible=String(form.get("visible"))==="true";const prefixes=MAP[department as keyof typeof MAP];const matches=(href:string)=>prefixes.some((prefix)=>href===prefix||href.startsWith(`${prefix}/`));const publicNav=await getWebsiteNavigation();const publicHrefs=[...new Set([...publicNav.header,...publicNav.footer].map((item)=>item.href))].filter(matches);const dashboardHrefs=flattenNavigation(dashboardNavigation).map((item)=>item.href).filter(matches);const adminHrefs=flattenNavigation(adminNavigation).map((item)=>item.href).filter(matches);await setManyNavigationVisibility([...publicHrefs.map((href)=>({surface:"PUBLIC_SITE" as const,href,visible})),...dashboardHrefs.map((href)=>({surface:"USER_DASHBOARD" as const,href,visible})),...adminHrefs.map((href)=>({surface:"ADMIN_PANEL" as const,href,visible}))]);await writeAuditLog({actorId:session.user.id,action:"UPDATE",department:department as "HEALTHCARE"|"COMMERCE"|"LEARNING"|"BLOG",targetType:"DepartmentNavigation",targetId:department,metadata:{visible,entries:publicHrefs.length+dashboardHrefs.length+adminHrefs.length},ipAddress:clientIp(request),userAgent:userAgent(request)});revalidatePath("/", "layout");return appRedirectWithMessage(path,"success",`${department} navigation ${visible?"enabled":"hidden"}.`);}catch(error){console.error("Department navigation update failed",error);return appRedirectWithMessage(path,"error",error instanceof Error?error.message:"Department control could not be updated.");}
}
