import ServiceCard from "./ServiceCard.jsx";
import { useSettings } from "../context/SettingsContext.jsx";
import { cardGridAppearance } from "../lib/themeAppearance.js";

export default function ServicesSection({
  services,
  lang,
  t,
  onViewPlans,
}) {
  const { settings } = useSettings();
  return (
    <div
      className="services-grid all-services-grid catalog-expanded"
      data-count={services.length}
      {...cardGridAppearance(settings.cardTheme)}
    >
      {/* The catalog is visible immediately, whether or not a card is in the viewport. */}
      {services.map((service) => (
        <ServiceCard
          key={service.id}
          service={service}
          lang={lang}
          t={t}
          onViewPlans={onViewPlans}
        />
      ))}
    </div>
  );
}
