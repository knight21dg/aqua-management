/**
 * Links that open the person's own dialler and WhatsApp. Nothing goes through AquaFlow, and no
 * message is written for them.
 */
export interface ContactLinks {
  call: string;
  whatsapp: string;
}

/** Null when there is no number, or it is not an Indian mobile number as the server stores it. */
export function contactLinks(mobile: string | null | undefined): ContactLinks | null {
  if (!mobile || !/^\+91[6-9]\d{9}$/.test(mobile)) return null;
  return { call: `tel:${mobile}`, whatsapp: `https://wa.me/${mobile.slice(1)}` };
}
