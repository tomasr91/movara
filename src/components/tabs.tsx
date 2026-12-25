import { SectionTabs } from "./client";

export const ActivityTabs = () => <SectionTabs tabs={[{ href: "/activiteiten", label: "Overzicht" }, { href: "/activiteiten/dashboard", label: "Dashboard" }, { href: "/activiteiten/kalender", label: "Kalender" }, { href: "/training", label: "Kracht" }]} />;
export const TrainingTabs = () => <SectionTabs tabs={[{ href: "/training", label: "Schema's" }, { href: "/training/oefeningen", label: "Oefeningen" }, { href: "/training/geschiedenis", label: "Geschiedenis" }, { href: "/activiteiten", label: "Alle activiteiten" }]} />;
export const FoodTabs = () => <SectionTabs tabs={[{ href: "/voeding", label: "Dag" }, { href: "/voeding/maaltijden", label: "Maaltijden" }, { href: "/voeding/historie", label: "Historie" }]} />;
export const AnalyseTabs = () => <SectionTabs tabs={[{ href: "/analyse", label: "Overzicht" }, { href: "/analyse/kracht", label: "Kracht" }, { href: "/analyse/spiergroepen", label: "Spiergroepen" }, { href: "/analyse/hardlopen", label: "Hardlopen" }, { href: "/analyse/lichaam", label: "Lichaam" }, { href: "/analyse/herstel", label: "Herstel" }, { href: "/analyse/week", label: "Weekrapport" }]} />;
export const CoachTabs = () => <SectionTabs tabs={[{ href: "/coach", label: "Inzichten" }, { href: "/coach/chat", label: "Vragen" }, { href: "/coach/adviezen", label: "Adviezen" }]} />;
export const SettingsTabs = () => <SectionTabs tabs={[{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/integraties", label: "Integraties" }, { href: "/instellingen/gegevens", label: "Gegevens" }]} />;
