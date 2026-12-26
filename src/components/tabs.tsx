import { SectionTabs } from "./client";

export const AnalyseTabs = () => <SectionTabs tabs={[{ href: "/analyse", label: "Overzicht" }, { href: "/analyse/lichaam", label: "Lichaam" }]} />;
export const CoachTabs = () => <SectionTabs tabs={[{ href: "/coach", label: "Inzichten" }, { href: "/coach/chat", label: "Vragen" }, { href: "/coach/adviezen", label: "Adviezen" }]} />;
export const SettingsTabs = () => <SectionTabs tabs={[{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/voeding", label: "Voeding" }, { href: "/instellingen/integraties", label: "Integraties" }, { href: "/instellingen/gegevens", label: "Gegevens" }]} />;
