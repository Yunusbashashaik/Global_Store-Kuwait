import { DEFAULT_WEBSITE_DESIGN } from "./websiteDesign.js";
import { DEFAULT_WEBSITE_THEME } from "./websiteTheme.js";
import { DEFAULT_BUTTON_HOVER } from "./buttonHover.js";
import { DEFAULT_CARD_THEME, DEFAULT_FOOTER_THEME } from "./themeCustomization.js";
import { DEFAULT_SEASONAL } from "./seasonal.js";
export const DEFAULT_SETTINGS = {
  seasonal: { ...DEFAULT_SEASONAL },
  cardTheme: { ...DEFAULT_CARD_THEME },
  footerTheme: { ...DEFAULT_FOOTER_THEME },
  buttonHover: DEFAULT_BUTTON_HOVER,
  websiteTheme: { ...DEFAULT_WEBSITE_THEME },
  websiteDesign: DEFAULT_WEBSITE_DESIGN,
  complaintEmail: "global2stor2@gmail.com",
  whatsappNumbers: ["923228791573", "923014968769"],
  aboutEn:
    "At Global Store, we bring world-class entertainment right to your screen without breaking the bank. We offer instant access to top premium OTT subscriptions in Kuwait at reasonable, budget-friendly prices—making streaming simple, affordable, and seamless.",
  aboutAr:
    "في Global Store، نقدم لك ترفيهاً عالمياً على شاشتك دون إرهاق ميزانيتك. نوفر وصولاً فورياً إلى أفضل اشتراكات OTT المميزة في الكويت بأسعار معقولة وصديقة للميزانية—لتجعل البث بسيطاً وميسور التكلفة وسلساً.",
  ownersEn: "Owned & Managed by M Fareed Tariq & M Zuhaib Tariq",
  ownersAr: "مملوك ويدار بواسطة م. فريد طارق وم. زهيب طارق",
  socialLinks: {
    whatsapp: "https://whatsapp.com/channel/0029Vb8CHOHJf05iTMmChh1U",
    instagram: "https://www.instagram.com/globalstoreold?igsh=MW1yZjdvZTYwODg1NQ==",
    tiktok: "https://www.tiktok.com/@globalstoreshub?_r=1&_t=ZS-98c4ZtYmpmR",
    youtube: "https://youtube.com/@globalstore-k7m?si=N-FuMtagfU6Z5Spa",
    facebook: "https://www.facebook.com/share/1C137NoNxY/",
  },
};
