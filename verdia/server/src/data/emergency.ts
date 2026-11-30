import type { Locale, ToxicityResult } from "../schemas/types.js";

export const EMERGENCY_CONTACTS: Record<Locale, ToxicityResult["emergencyContacts"]> = {
  en: [
    { label: "ASPCA Animal Poison Control", phone: "+1 888 426 4435", for: "pets" },
    { label: "Pet Poison Helpline", phone: "+1 855 764 7661", for: "pets" },
    { label: "US Poison Control", phone: "1 800 222 1222", for: "people" },
    { label: "NHS 111 (UK)", phone: "111", for: "people" },
  ],
  es: [
    { label: "Servicio de Información Toxicológica", phone: "+34 91 562 04 20", for: "people" },
    { label: "Emergencias 112", phone: "112", for: "people" },
    { label: "Contacta con tu veterinario o un servicio veterinario de urgencias", phone: "", for: "pets" },
  ],
};

export const DISCLAIMER: Record<Locale, string> = {
  en: "Verdia gives general information, not medical or veterinary advice. If ingestion is suspected, contact a professional now.",
  es: "Verdia ofrece información general, no consejo médico ni veterinario. Si sospechas que se ha ingerido, contacta ahora con un profesional.",
};
