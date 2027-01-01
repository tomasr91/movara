package nl.movara.weegschaal;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.format.DateUtils;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/** Eén scherm: de stappen die nog open staan, en daarna alleen of het werkt. */
public final class MainActivity extends Activity {
    private static final String BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND";
    private TextView title, text;
    private Button main, second;
    private boolean busy, asked;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        int pad = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad, pad, pad);
        title = new TextView(this); title.setTextSize(24); title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        text = new TextView(this); text.setTextSize(16); text.setPadding(0, pad / 2, 0, pad); text.setLineSpacing(0, 1.25f);
        main = new Button(this); second = new Button(this);
        main.setAllCaps(false); second.setAllCaps(false);
        for (View v : new View[] { title, text, main, second }) box.addView(v, new LinearLayout.LayoutParams(-1, -2));
        ScrollView all = new ScrollView(this);
        all.addView(box);
        all.setOnApplyWindowInsetsListener((v, i) -> { android.graphics.Insets b = i.getInsets(WindowInsets.Type.systemBars()); v.setPadding(b.left, b.top, b.right, b.bottom); return i; });
        setContentView(all);
        // De balk bovenin krijgt donkere tekens op een lichte achtergrond, en andersom.
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int bars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        getWindow().getInsetsController().setSystemBarsAppearance(night ? 0 : bars, bars);
        title.setTextColor(main.getCurrentTextColor()); text.setTextColor(main.getCurrentTextColor());
        link(getIntent());
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); link(i); }
    @Override protected void onResume() { super.onResume(); if (Sync.linked(this) && may(Sync.WEIGHT)) sync(); else show(); }

    /** Movara geeft de repo en de sleutel door. Een andere app kan dat ook proberen, dus eerst vragen waar het heen gaat. */
    private void link(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"movara-weegschaal".equals(u.getScheme()) || u.isOpaque()) return;
        String repo = u.getQueryParameter("repo"), token = u.getQueryParameter("sleutel");
        setIntent(new Intent(this, MainActivity.class));
        if (repo == null || token == null || !repo.matches("[\\w-]+/[\\w.-]+(/[\\w-]+)?") || !token.matches("\\w{20,300}")) return;
        new AlertDialog.Builder(this).setTitle("Koppelen aan Movara?").setMessage("Je metingen van de weegschaal gaan dan naar " + repo + " op GitHub.")
            .setNegativeButton("Annuleren", null)
            .setPositiveButton("Koppelen", (d, w) -> { Sync.prefs(this).edit().clear().putString("repo", repo).putString("token", token).apply(); SyncJob.schedule(this); next(); }).show();
    }

    private boolean may(String p) { return Sync.may(this, p); }
    /** De toestemming voor de achtergrond komt pas na die voor het lezen. Android 14 kent hem soms niet. */
    private boolean background() { try { getPackageManager().getPermissionInfo(BACKGROUND, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; } }
    private void next() {
        List<String> more = new ArrayList<>(Sync.missing(this));
        if (!may(Sync.WEIGHT)) { more.add(0, Sync.WEIGHT); ask(more.toArray(String[]::new)); }
        else if (offer()) { Sync.prefs(this).edit().putBoolean("offered", true).apply(); ask(more.toArray(String[]::new)); }
        else if (background() && !may(BACKGROUND)) ask(BACKGROUND);
        else sync();
    }
    /** Wie al gekoppeld was, krijgt één keer de vraag om de andere metingen ook door te geven. Daarna is nee ook goed. */
    private boolean offer() { return !Sync.missing(this).isEmpty() && !Sync.prefs(this).getBoolean("offered", false); }
    private void ask(String... p) {
        // Na twee keer weigeren toont Android niets meer. Dan kan het alleen nog bij Health Connect zelf.
        if (asked) { startActivity(new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, getPackageName())); return; }
        requestPermissions(p, 1);
    }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        boolean ok = r.length > 0;
        // Zonder gewicht of achtergrond gaat het niet vanzelf. De rest mag je weigeren.
        for (int i = 0; i < r.length; i++) if (r[i] != PackageManager.PERMISSION_GRANTED && (Sync.WEIGHT.equals(p[i]) || BACKGROUND.equals(p[i]))) ok = false;
        if (may(Sync.WEIGHT)) Sync.prefs(this).edit().putBoolean("offered", true).apply();
        asked = !ok;
        if (ok) next(); else show();
    }

    private void sync() {
        if (busy) return;
        busy = true; show();
        new Thread(() -> { SyncJob.schedule(this); Sync.run(this); runOnUiThread(() -> { busy = false; if (!isDestroyed()) show(); }); }).start();
    }

    private void show() {
        second.setVisibility(View.GONE); main.setVisibility(View.VISIBLE); main.setEnabled(!busy);
        String error = Sync.prefs(this).getString("error", null);
        int n = Sync.prefs(this).getInt("n", 0);
        long at = Sync.prefs(this).getLong("at", 0);
        if (!Sync.linked(this)) {
            say("Koppel met Movara", "Deze app stuurt je metingen uit Fitdays door naar Movara. Open Movara, ga naar Instellingen, Koppelingen en tik bij Weegschaal op Koppelen.");
            main.setVisibility(View.GONE);
        } else if (!may(Sync.WEIGHT)) {
            say("Geef toestemming", "Zet alles aan: gewicht, vet, vetvrije massa, water, botmassa en rustverbranding. De app leest alleen wat Fitdays meet.");
            button(main, "Toestemming geven", this::next);
        } else if (busy) {
            say("Even kijken", "De app zoekt naar nieuwe metingen.");
            main.setVisibility(View.GONE);
        } else if (error != null) {
            say("Het lukt nog niet", error);
            button(main, "Opnieuw proberen", this::sync);
        } else if (n == 0) {
            say("Nog geen metingen", "Zet in Fitdays bij de instellingen Health Connect aan, en weeg je daarna een keer.");
            button(main, "Opnieuw kijken", this::sync);
            second();
        } else if (offer()) {
            say("Er kan meer mee", "Naast je gewicht kan Movara ook je vet, spieren, water, botmassa en rustverbranding laten zien. Sta dat hieronder toe.");
            button(main, "Toestaan", this::next);
        } else if (background() && !may(BACKGROUND)) {
            say("Bijna klaar", "Je metingen staan in Movara. Sta ook lezen op de achtergrond toe, dan gaat het voortaan vanzelf.");
            button(main, "Toestaan", this::next);
        } else {
            say("Het werkt", (n == 1 ? "1 meting" : n + " metingen") + " in de laatste dertig dagen. Laatst gekeken: " + (System.currentTimeMillis() - at < DateUtils.MINUTE_IN_MILLIS ? "zojuist" : DateUtils.getRelativeTimeSpanString(at, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS)) + "."
                + (background() ? " Je hoeft deze app niet meer te openen." : " Open deze app na het wegen, dan gaat de meting mee."));
            button(main, "Nu kijken", this::sync);
        }
    }
    private void second() { second.setVisibility(View.VISIBLE); button(second, "Health Connect openen", () -> startActivity(new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"))); }
    private void say(String a, String b) { title.setText(a); text.setText(b); }
    private void button(Button b, String label, Runnable f) { b.setText(label); b.setOnClickListener(v -> f.run()); }
}
