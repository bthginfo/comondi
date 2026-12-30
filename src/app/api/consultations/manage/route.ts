import { handler, ipKey, json, readJson, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/db";
import { manageBooking } from "@/lib/consultations/model";
import { manageAppointment } from "@/lib/consultations/service";
import { revalidateConsultations } from "@/lib/server/public-widgets";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const POST = handler(async (request: Request) => {
  sameOrigin(request);
  await rateLimit(ipKey(request, "manage-appointment"), 24, 60);
  const input = manageBooking.parse(await readJson(request, 3000));
  const appointment = await manageAppointment(input);
  if (input.action !== "read") revalidateConsultations();
  return json(appointment);
});
