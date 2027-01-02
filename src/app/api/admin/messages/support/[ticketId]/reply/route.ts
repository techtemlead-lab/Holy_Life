import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { requiredSupportText } from "@/lib/support/validation";

export async function POST(request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }): Promise<NextResponse> {
  const { ticketId } = await params; const path = `/admin/messages/support/${ticketId}`;
  try {
    assertSameOrigin(request);
    const session=await getCurrentSession();
    if(!session||(!hasPermission(session.user,"system.messaging.campaign.send")&&!session.user.isSuperAdmin)) return appRedirectWithMessage(path,"error","Support reply permission is required.");
    const form=await readForm(request); const message=requiredSupportText(form,"message",4000);
    const ticket=await db.supportTicket.findFirst({where:{id:ticketId,status:{not:"CLOSED"}},select:{id:true,userId:true,code:true}}); if(!ticket) throw new Error("Ticket is unavailable or closed.");
    await db.$transaction(async(tx)=>{await tx.supportMessage.create({data:{ticketId,authorUserId:session.user.id,body:message,isStaff:true}});await tx.supportTicket.update({where:{id:ticketId},data:{status:"WAITING_ON_USER",lastMessageAt:new Date()}});});
    await createDashboardNotification({userId:ticket.userId,kind:"ACTION",department:"SYSTEM",dedupeKey:`support:${ticketId}:${Date.now()}`,title:`Support update · ${ticket.code}`,message:`Holy Life support replied to your ticket:\n\n${message.slice(0, 600)}`,href:`/dashboard/support/${ticketId}`});
    await writeAuditLog({actorId:session.user.id,action:"UPDATE",department:"SYSTEM",targetType:"SupportTicket",targetId:ticketId,metadata:{event:"staff_reply"},ipAddress:clientIp(request),userAgent:userAgent(request)});
    return appRedirectWithMessage(path,"success","Reply sent and member notified.");
  } catch(error){console.error("Admin support reply failed",error);return appRedirectWithMessage(path,"error",error instanceof Error?error.message:"Reply could not be sent.");}
}
