import { SectionTabs } from "./client";
import { PageHeader } from "./ui";

/** Titel, weg terug en tabjes, op elke pagina van Instellingen hetzelfde. */
export const SettingsTabs = () => <><PageHeader back={{ href: "/", label: "Home" }} title="Instellingen" /><SectionTabs tabs={[{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/doelen", label: "Doelen" }, { href: "/instellingen/voeding", label: "Voeding" }, { href: "/instellingen/integraties", label: "Koppelingen" }, { href: "/instellingen/gegevens", label: "Gegevens" }]} /></>;
