import app from "$app/app.config";
import { SectionTabs } from "./client";
import { PageHeader } from "./ui";

/** Titel, weg terug en tabjes, op elke pagina van Instellingen hetzelfde. */
export const SettingsTabs = () => <><PageHeader back={{ href: "/", label: "Home" }} title="Instellingen" /><SectionTabs tabs={app.settings} /></>;
