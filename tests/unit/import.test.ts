import { describe, expect, it } from "vitest";
import { authConfig, bearerOk, createSession, verifySession } from "@/lib/auth";
import { toActivity, toSleep } from "@/lib/domain/garmin-parse";
import { parseTrackFile, sportSlug, TrackError } from "@/lib/domain/track-file";

// 0,009 graad noorderbreedte is ongeveer 1 km.
const gpx = (extra = "") => `<gpx><trk><name>Ochtendrun</name><type>running</type><trkseg>${Array.from({ length: 22 }, (_, i) => `<trkpt lat="${52 + i * 0.0009}" lon="5"><ele>${i}</ele><time>${new Date(Date.UTC(2026, 5, 1, 6, 0, i * 30)).toISOString()}</time><extensions><hr>${140 + (i % 3)}</hr></extensions></trkpt>`).join("")}</trkseg></trk>${extra}</gpx>`;

describe("bestanden", () => {
  it("leest een GPX met afstand, duur en hartslag", () => {
    const [t] = parseTrackFile(gpx());
    expect(t.name).toBe("Ochtendrun");
    expect(t.durationS).toBe(630);
    expect(t.distanceM).toBeGreaterThan(2070); expect(t.distanceM).toBeLessThan(2130);
    expect(t.avgHr).toBe(141); expect(t.splits.length).toBeGreaterThanOrEqual(2);
    expect(t.route.length).toBeGreaterThan(1);
  });
  it("weigert iets anders dan een route", () => { expect(() => parseTrackFile("<html></html>")).toThrow(TrackError); expect(() => parseTrackFile("geen xml")).toThrow(TrackError); });
  it("vertaalt sporten van andere bronnen", () => expect([sportSlug("running"), sportSlug("walking"), sportSlug("iets vreemds"), sportSlug("e_bike_fitness"), sportSlug("road_biking"), sportSlug("e_bike_mountain")]).toEqual(["hardlopen", "wandelen", "overig", "woon-werk-elektrisch", "fietsen", "fietsen"]));
});

describe("garmin", () => {
  it("leest een activiteit", () => expect(toActivity({ activityId: 7, startTimeGMT: "2026-06-01 06:00:00", duration: 1800.4, distance: 5012.3, averageHR: 151, activityType: { typeKey: "running" }, activityName: "Rondje" })).toMatchObject({ externalId: "7", typeSlug: "hardlopen", durationS: 1800, distanceM: 5012, avgHr: 151, startedAt: new Date("2026-06-01T06:00:00Z") }));
  it("slaat onvolledige regels over", () => { expect(toActivity({ activityId: 7 })).toBeNull(); expect(toActivity({ startTimeGMT: "2026-06-01 06:00:00", duration: 10 })).toBeNull(); expect(toSleep({ calendarDate: "2026-06-01" })).toBeNull(); });
  it("leest slaap", () => expect(toSleep({ calendarDate: "2026-06-01", values: { sleepTimeSeconds: 27_000 } })).toEqual({ date: "2026-06-01", minutes: 450 }));
});

describe("toegang", () => {
  const secret = "s".repeat(32);
  it("blijft in productie dicht zonder wachtwoord", () => { expect(authConfig({ NODE_ENV: "production" }).mode).toBe("misconfigured"); expect(authConfig({ NODE_ENV: "production", APP_PASSWORD: "kort", SESSION_SECRET: secret }).mode).toBe("misconfigured"); expect(authConfig({ NODE_ENV: "production", APP_PASSWORD: "lang-genoeg-1", SESSION_SECRET: secret }).mode).toBe("password"); });
  it("sessie is geldig, verloopt en is niet te vervalsen", async () => {
    const t = await createSession(secret, 0);
    expect(await verifySession(t, secret, 1000)).toBe(true); expect(await verifySession(t, secret, 91 * 86_400_000)).toBe(false);
    expect(await verifySession(t, "x".repeat(32), 1000)).toBe(false); expect(await verifySession(`${t}0`, secret, 1000)).toBe(false); expect(await verifySession(undefined, secret)).toBe(false);
  });
  it("importtoken moet kloppen en bestaan", async () => { expect(await bearerOk("Bearer geheim-geheim-geheim", "geheim-geheim-geheim")).toBe(true); expect(await bearerOk("Bearer fout", "geheim-geheim-geheim")).toBe(false); expect(await bearerOk("Bearer kort", "kort")).toBe(false); expect(await bearerOk("Bearer ", "")).toBe(false); expect(await bearerOk(null, undefined)).toBe(false); });
});
