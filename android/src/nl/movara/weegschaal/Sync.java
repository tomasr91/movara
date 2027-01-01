package nl.movara.weegschaal;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.BasalMetabolicRateRecord;
import android.health.connect.datatypes.BodyFatRecord;
import android.health.connect.datatypes.BodyWaterMassRecord;
import android.health.connect.datatypes.BoneMassRecord;
import android.health.connect.datatypes.InstantRecord;
import android.health.connect.datatypes.LeanBodyMassRecord;
import android.health.connect.datatypes.WeightRecord;
import android.os.OutcomeReceiver;
import android.util.Base64;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.function.ToDoubleFunction;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Leest wat Fitdays in Health Connect zette en bewaart het in de privé-repo van Movara. Verder gaat er niets naartoe. */
final class Sync {
    static final String FILE = "inbox/weegschaal.json";
    /** Health Connect geeft een app niet meer dan de laatste dertig dagen voor de toestemming. */
    private static final Duration WINDOW = Duration.ofDays(30);
    /** Vet, water en de rest horen bij het gewicht dat vrijwel tegelijk gemeten is. */
    private static final long SAME_MS = 5 * 60_000;

    private static final String MAY = "android.permission.health.READ_";
    static final String WEIGHT = MAY + "WEIGHT";
    /** Wat er bij een gewicht hoort: de toestemming, de naam in het bestand, de afronding en hoe je het leest. */
    private record Extra<T extends InstantRecord>(String permission, String name, int digits, Class<T> type, ToDoubleFunction<T> value) {}
    private static final double KCAL_PER_WATT_DAY = 86_400 / 4_184.0;
    private static final List<Extra<?>> EXTRAS = List.of(
        new Extra<>(MAY + "BODY_FAT", "fat", 1, BodyFatRecord.class, r -> r.getPercentage().getValue()),
        new Extra<>(MAY + "LEAN_BODY_MASS", "lean", 2, LeanBodyMassRecord.class, r -> r.getMass().getInGrams() / 1000),
        new Extra<>(MAY + "BONE_MASS", "bone", 2, BoneMassRecord.class, r -> r.getMass().getInGrams() / 1000),
        new Extra<>(MAY + "BODY_WATER_MASS", "water", 2, BodyWaterMassRecord.class, r -> r.getBodyWaterMass().getInGrams() / 1000),
        new Extra<>(MAY + "BASAL_METABOLIC_RATE", "bmr", 0, BasalMetabolicRateRecord.class, r -> r.getBasalMetabolicRate().getInWatts() * KCAL_PER_WATT_DAY));
    static boolean may(Context c, String permission) { return c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }
    /** De metingen waar nog geen toestemming voor is, naast het gewicht. */
    static List<String> missing(Context c) { return EXTRAS.stream().map(Extra::permission).filter(p -> !may(c, p)).toList(); }

    /** Een fout met een tekst voor op het scherm. */
    static final class Known extends Exception {
        final boolean retry;
        Known(String text, boolean retry) { super(text); this.retry = retry; }
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("movara", Context.MODE_PRIVATE); }
    static boolean linked(Context c) { return prefs(c).contains("token"); }

    /** Eén beurt. Bewaart de uitkomst voor het scherm. Geeft terug of het zin heeft om het snel nog eens te proberen. */
    static synchronized boolean run(Context c) {
        try {
            int n = once(c);
            prefs(c).edit().putLong("at", System.currentTimeMillis()).putInt("n", n).remove("error").apply();
            return false;
        } catch (Known e) {
            prefs(c).edit().putString("error", e.getMessage()).apply();
            return e.retry;
        } catch (Exception e) {
            prefs(c).edit().putString("error", "Er ging iets mis (" + e.getClass().getSimpleName() + ").").apply();
            return false;
        }
    }

    private static int once(Context c) throws Exception {
        Instant end = Instant.now(), start = end.minus(WINDOW);
        List<WeightRecord> weights = read(c, WeightRecord.class, start, end);
        List<JSONObject> found = new ArrayList<>();
        for (WeightRecord w : weights) {
            JSONObject o = new JSONObject().put("at", w.getTime().toString())
                .put("day", w.getTime().atZone(w.getZoneOffset() != null ? w.getZoneOffset() : ZoneId.systemDefault()).toLocalDate().toString())
                .put("kg", Math.round(w.getWeight().getInGrams() / 10) / 100.0);
            found.add(o);
        }
        if (!found.isEmpty()) for (Extra<?> e : EXTRAS) if (may(c, e.permission())) add(c, e, weights, found, start, end);
        if (found.isEmpty()) return 0;
        upload(c, found, start);
        return found.size();
    }

    /** Zet één soort meting bij de gewichten waar hij het dichtst bij ligt in tijd. */
    private static <T extends InstantRecord> void add(Context c, Extra<T> e, List<WeightRecord> weights, List<JSONObject> found, Instant start, Instant end) throws Exception {
        List<T> all = read(c, e.type(), start, end);
        double round = Math.pow(10, e.digits());
        for (int i = 0; i < found.size(); i++) {
            long best = SAME_MS + 1;
            for (T r : all) {
                long apart = Math.abs(Duration.between(r.getTime(), weights.get(i).getTime()).toMillis());
                if (apart < best) { best = apart; found.get(i).put(e.name(), Math.round(e.value().applyAsDouble(r) * round) / round); }
            }
        }
    }

    private static <T extends InstantRecord> List<T> read(Context c, Class<T> type, Instant start, Instant end) throws Exception {
        HealthConnectManager hc = c.getSystemService(HealthConnectManager.class);
        if (hc == null) throw new Known("Health Connect staat niet op deze telefoon.", false);
        CompletableFuture<List<T>> done = new CompletableFuture<>();
        hc.readRecords(new ReadRecordsRequestUsingFilters.Builder<>(type)
            .setTimeRangeFilter(new TimeInstantRangeFilter.Builder().setStartTime(start).setEndTime(end).build()).setPageSize(1000).build(),
            Runnable::run, new OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>() {
                @Override public void onResult(ReadRecordsResponse<T> r) { done.complete(r.getRecords()); }
                @Override public void onError(HealthConnectException e) { done.completeExceptionally(e); }
            });
        List<T> out = new ArrayList<>();
        try {
            // Alleen van Fitdays. Een andere app kan een oud gewicht herhalen.
            for (T r : done.get(30, TimeUnit.SECONDS)) if (fitdays(r.getMetadata().getDataOrigin().getPackageName())) out.add(r);
        } catch (ExecutionException e) {
            if (e.getCause() instanceof HealthConnectException h && h.getErrorCode() == HealthConnectException.ERROR_SECURITY) throw new Known("Movara weegschaal mag je gewicht nog niet lezen.", false);
            throw new Known("Health Connect gaf geen antwoord.", true);
        }
        return out;
    }
    static boolean fitdays(String app) { return app != null && (app.startsWith("cn.fitdays.") || app.startsWith("cn.icomon.")); }

    /** Oudere metingen in het bestand blijven staan. Binnen de dertig dagen geldt wat Health Connect nu zegt. */
    private static void upload(Context c, List<JSONObject> found, Instant start) throws Exception {
        JSONObject there = github(c, "GET", null);
        String sha = there == null ? null : there.getString("sha");
        Map<Instant, JSONObject> all = new TreeMap<>();
        JSONArray old = new JSONArray();
        if (there != null) try {
            old = new JSONObject(new String(Base64.decode(there.getString("content"), Base64.DEFAULT), StandardCharsets.UTF_8)).getJSONArray("weights");
            for (int i = 0; i < old.length(); i++) { Instant at = Instant.parse(old.getJSONObject(i).getString("at")); if (at.isBefore(start)) all.put(at, old.getJSONObject(i)); }
        } catch (JSONException | java.time.DateTimeException e) { old = new JSONArray(); all.clear(); }
        for (JSONObject o : found) all.put(Instant.parse(o.getString("at")), o);
        JSONArray next = new JSONArray(all.values());
        if (sha != null && next.toString().equals(old.toString())) return;
        String text = new JSONObject().put("at", Instant.now().toString()).put("weights", next).toString(1);
        JSONObject body = new JSONObject().put("message", "Weegschaal bijgewerkt").put("content", Base64.encodeToString(text.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP));
        if (sha != null) body.put("sha", sha);
        github(c, "PUT", body);
    }

    /** De repo is naam/repo, of naam/repo/map als twee mensen één repo delen. Net als in web/github.ts. */
    static String address(String repo) {
        String[] p = repo.split("/");
        return "https://api.github.com/repos/" + p[0] + "/" + p[1] + "/contents/" + (p.length > 2 ? "personen/" + p[2] + "/" : "") + FILE;
    }
    private static JSONObject github(Context c, String method, JSONObject body) throws Exception {
        SharedPreferences p = prefs(c);
        if (!linked(c)) throw new Known("Nog niet gekoppeld aan Movara.", false);
        int code;
        String text;
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(address(p.getString("repo", ""))).openConnection();
            h.setRequestMethod(method);
            h.setConnectTimeout(20_000); h.setReadTimeout(30_000); h.setInstanceFollowRedirects(false);
            h.setRequestProperty("Authorization", "Bearer " + p.getString("token", ""));
            h.setRequestProperty("Accept", "application/vnd.github+json");
            h.setRequestProperty("User-Agent", "movara-weegschaal");
            if (body != null) { h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json"); h.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            code = h.getResponseCode();
            try (InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream()) { text = in == null ? "" : new String(in.readAllBytes(), StandardCharsets.UTF_8); }
        } catch (IOException e) { throw new Known("Geen verbinding met GitHub.", true); }
        if (code == 200 || code == 201) return new JSONObject(text);
        if (code == 404 && method.equals("GET")) return null;
        if (code == 401) throw new Known("De sleutel is verlopen. Koppel opnieuw vanuit Movara.", false);
        if (code == 403 || code == 404) throw new Known("De sleutel mag niet schrijven in je repo.", false);
        throw new Known("Bewaren lukte niet (code " + code + ").", code == 409 || code == 422 || code == 429 || code >= 500);
    }
    private Sync() {}
}
