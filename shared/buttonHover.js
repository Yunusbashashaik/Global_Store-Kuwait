// Settings are independent from card and footer themes and use the existing settings table.
export const BUTTON_HOVER_EFFECTS = Object.freeze([
  { id: "existing", en: "Existing", ar: "الحالي", description: "Current button style", descriptionAr: "نمط الزر الحالي" },
  { id: "liquid", en: "Liquid Gradient", ar: "التدرج السائل", description: "Rainbow liquid rises, ripples and splashes", descriptionAr: "سائل متدرج يرتفع ويتموج عند المرور" },
  { id: "neon", en: "Neon Energy Border", ar: "حدود نيون متحركة", description: "Luminous moving outline", descriptionAr: "إطار مضيء متحرك" },
  { id: "particles", en: "Particle Sphere", ar: "كرة الجزيئات", description: "Orbiting particles around the pointer", descriptionAr: "جزيئات تدور حول المؤشر" },
  { id: "stars", en: "Space Stars", ar: "نجوم الفضاء", description: "A miniature moving star field", descriptionAr: "نجوم صغيرة متحركة" },
]);
export const DEFAULT_BUTTON_HOVER = "existing";
export const isButtonHover = value => BUTTON_HOVER_EFFECTS.some(effect => effect.id === value);
export const normalizeButtonHover = value => isButtonHover(value) ? value : DEFAULT_BUTTON_HOVER;
