// Match product names rather than account types such as "Shared" or "Premium".
export const categories = [
  { id: "all", en: "All", ar: "الكل" },
  { id: "ott", en: "OTT", ar: "البث", match: /netflix|prime video|mubi|\bosn|crunchyroll|youtube|disney|zee5|hulu|ullu|peacock|sony liv|starzplay|apple tv|hbo|\bmax\b|paramount|shahid|chaupal|\btod\b|iptv|\bott\b|نتفليكس|شاهد|ديزني|برايم فيديو/i },
  { id: "vpn", en: "VPN", ar: "VPN", match: /vpn|surfshark|في بي إن/i },
  { id: "music", en: "Music", ar: "الموسيقى", match: /music|spotify|anghami|سبوتيفاي|موسيقى/i },
  { id: "ai", en: "AI", ar: "الذكاء الاصطناعي", match: /\bai\b|chatgpt|gemini|grok|claude|genspark|grammarly|ذكاء اصطناعي/i },
  { id: "design", en: "Design & Editing", ar: "التصميم والمونتاج", match: /canva|capcut|adobe|photoshop|كانفا|كاب كت/i },
  { id: "other", en: "Other", ar: "أخرى" },
];

export function categoryOf(service) {
  const name = [service.nameEn, service.nameAr].filter(Boolean).join(" ");
  return categories.find(category => category.match?.test(name))?.id || "other";
}
