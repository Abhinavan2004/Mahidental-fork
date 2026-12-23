export const CLINIC_INFO = {
  name: "Mahi Dental Care",
  category: "Multi-Speciality Dental Hospital",
  doctor: {
    name: "Dr. Jarugumalli Mahendra",
    qualification: "BDS, RIMS",
    designation: "Implantologist",
  },
  phones: ["+91 81213 29450", "+91 63000 69849"] as const,
  whatsappNumber: "918121329450",
  workingHours: "Daily, 9:00 AM–9:00 PM",
  address:
    "Reddy Colony / opposite Bus Stand, LBS Road / Pileru Main Road, Pileru, Andhra Pradesh – 517214",
  mapUrl:
    "https://www.google.com/maps/search/?api=1&query=Mahi+Dental+Care+Reddy+Colony+Opposite+Bus+Stand+LBS+Road+Pileru+Andhra+Pradesh+517214",
} as const;

function formatClinicDateTime(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

export function getClinicDateTime(now: Date = new Date()) {
  const current = formatClinicDateTime(now);
  const nextMinute = formatClinicDateTime(new Date(now.getTime() + 60_000));
  return {
    ...current,
    minTime: nextMinute.date === current.date ? nextMinute.time : undefined,
  };
}

export function isValidAppointmentDateTime(
  date: string,
  time: string,
  now: Date = new Date(),
) {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!dateParts) return false;
  if (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return false;
  }

  const parsedDate = new Date(
    Date.UTC(
      Number(dateParts[1]),
      Number(dateParts[2]) - 1,
      Number(dateParts[3]),
    ),
  );
  if (parsedDate.toISOString().slice(0, 10) !== date) return false;

  const current = getClinicDateTime(now);
  if (date < current.date) return false;
  if (date > current.date || !time) return true;
  return current.minTime !== undefined && time >= current.minTime;
}

export function buildWhatsAppUrl(params?: {
  patientName?: string;
  whatsappNumber?: string;
  serviceName?: string;
  preferredDate?: string;
  preferredTime?: string;
  message?: string;
}) {
  const lines = ["Hello Mahi Dental Care, I would like to request an appointment."];
  if (params?.patientName) lines.push(`Name: ${params.patientName}`);
  if (params?.whatsappNumber)
    lines.push(`WhatsApp Number: +91 ${params.whatsappNumber}`);
  if (params?.serviceName) lines.push(`Service: ${params.serviceName}`);
  if (params?.preferredDate) lines.push(`Preferred Date: ${params.preferredDate}`);
  if (params?.preferredTime) lines.push(`Preferred Time: ${params.preferredTime}`);
  if (params?.message) lines.push(`Note: ${params.message}`);

  return `https://wa.me/${CLINIC_INFO.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildTelUrl(phone: string) {
  return `tel:${phone.replace(/\s+/g, "")}`;
}
