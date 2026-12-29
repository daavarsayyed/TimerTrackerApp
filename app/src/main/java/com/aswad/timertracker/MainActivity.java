package com.aswad.timertracker;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends Activity implements PlayService.Ui {
    private static final int LOC = 11, NOTIF = 12, EXPORT = 21, IMPORT = 22;
    private final Handler h = new Handler(Looper.getMainLooper());
    private WebView web;
    private boolean ready;
    private int top, bot, voiceMax = 27;
    private String exportText;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Notes.channels(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0A1129);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(Math.min(130, Math.round(getResources().getConfiguration().fontScale * 100)));
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        edge();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    @SuppressWarnings("deprecation")
    private void edge() {
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        View root = (View) web.getParent();
        root.setOnApplyWindowInsetsListener((v, w) -> {
            int l, r, t, d, ime = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets s = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                l = s.left; r = s.right; t = s.top; d = s.bottom;
                ime = w.getInsets(WindowInsets.Type.ime()).bottom;
            } else {
                l = w.getSystemWindowInsetLeft(); r = w.getSystemWindowInsetRight(); t = w.getSystemWindowInsetTop(); d = w.getSystemWindowInsetBottom();
            }
            v.setPadding(l, 0, r, ime);
            float k = getResources().getDisplayMetrics().density;
            top = Math.round(t / k);
            bot = ime > 0 ? 0 : Math.round(d / k);
            insets();
            return w;
        });
    }

    private void insets() { send("insets", "top", top, "bot", bot); }

    /** JavaScript ko khabar: naam, phir key aor value ke jode. */
    private void send(String t, Object... kv) {
        JSONObject o = new JSONObject();
        try {
            o.put("t", t);
            for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]);
        } catch (JSONException e) { return; }
        String js = "window.onNative&&onNative(" + o.toString().replace("\u2028", " ").replace("\u2029", " ") + ")";
        h.post(() -> { if (ready) web.evaluateJavascript(js, null); });
    }

    @Override public void ginti(String state, int n, int count, String msg) { send("ginti", "state", state, "n", n, "count", count, "remind", PlayService.reminding, "msg", msg == null ? JSONObject.NULL : msg); }

    private void go(Intent i) {
        String v = i == null ? null : i.getStringExtra("view");
        if (v == null) return;
        String p = i.getStringExtra("p");
        send("go", "v", v, "p", p == null ? "" : p);
        i.removeExtra("view");
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (ready) go(i); }

    @Override
    protected void onResume() {
        super.onResume();
        PlayService.ui = this;
        SensorManager sm = getSystemService(SensorManager.class);
        Sensor acc = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (acc != null) sm.registerListener(tilt, acc, SensorManager.SENSOR_DELAY_UI, h);
        if (PlayService.alarmOn && PlayService.hard) { startActivity(new Intent(this, TahajjudActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; }
        if (ready) { send("resume"); ginti(PlayService.state, PlayService.num, PlayService.count, null); }
    }

    @Override protected void onPause() { super.onPause(); getSystemService(SensorManager.class).unregisterListener(tilt); if (PlayService.ui == this) PlayService.ui = null; }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    // ================= 3D: device tircha karne par manzar sarakta hai =================

    private float ax, ay, sentX = 99, sentY = 99;
    private long tiltAt;
    private final SensorEventListener tilt = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
            float x = e.values[0], y = e.values[1], z = e.values[2];
            float a = (float) Math.toDegrees(Math.atan2(x, Math.sqrt(y * y + z * z))), b = (float) Math.toDegrees(Math.atan2(y, z));
            ax += (a - ax) * 0.25f;
            ay += (b - ay) * 0.25f;
            long now = SystemClock.uptimeMillis();
            if (!ready || now - tiltAt < 60 || Math.abs(ax - sentX) + Math.abs(ay - sentY) < 0.7f) return;
            tiltAt = now;
            sentX = ax;
            sentY = ay;
            web.evaluateJavascript("window.onTilt&&(window.TILT=1,onTilt(" + Math.round(ax * 10) / 10f + "," + Math.round(ay * 10) / 10f + "))", null);
        }
        @Override public void onAccuracyChanged(Sensor s, int a) {}
    };

    private void open(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException | SecurityException e) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }
    }

    private void voice(boolean loud) {
        Voice.prepare(this, voiceMax, ok -> {
            send("info");
            if (!ok && loud) {
                send("toast", "msg", "Install the Google English voice, then come back");
                open(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));
            }
        });
    }

    // ================= location =================

    private boolean granted(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private void locate(boolean asked) {
        if (!granted(Manifest.permission.ACCESS_COARSE_LOCATION)) {
            if (asked) requestPermissions(new String[] {Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}, LOC);
            return;
        }
        find(asked);
    }

    @SuppressLint("MissingPermission")
    @SuppressWarnings("deprecation")
    private void find(boolean asked) {
        LocationManager m = getSystemService(LocationManager.class);
        Location best = null;
        String use = null;
        for (String p : m.getProviders(true)) {
            if (p.equals(LocationManager.PASSIVE_PROVIDER)) continue;
            if (p.equals(LocationManager.GPS_PROVIDER) && !granted(Manifest.permission.ACCESS_FINE_LOCATION)) continue;
            if (use == null || p.equals("fused") || p.equals(LocationManager.NETWORK_PROVIDER) && !use.equals("fused")) use = p;
            try {
                Location l = m.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            } catch (SecurityException e) { /* yeh provider chhod do */ }
        }
        if (best != null && System.currentTimeMillis() - best.getTime() < 10 * 60_000) { found(best, asked); return; }
        if (use == null) { if (asked) send("loc", "error", "off"); return; }
        final Location old = best;
        final boolean[] done = {false};
        final LocationListener[] ls = new LocationListener[1];
        ls[0] = new LocationListener() {
            @Override public void onLocationChanged(Location l) { if (!done[0]) { done[0] = true; m.removeUpdates(this); found(l, asked); } }
            @Override public void onStatusChanged(String p, int s, Bundle b) {}
            @Override public void onProviderEnabled(String p) {}
            @Override public void onProviderDisabled(String p) {}
        };
        try {
            m.requestLocationUpdates(use, 0, 0, ls[0], Looper.getMainLooper());
            if (!use.equals(LocationManager.GPS_PROVIDER) && granted(Manifest.permission.ACCESS_FINE_LOCATION) && m.isProviderEnabled(LocationManager.GPS_PROVIDER)) m.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0, 0, ls[0], Looper.getMainLooper());
        } catch (SecurityException | IllegalArgumentException e) { if (asked) send("loc", "error", "none"); return; }
        h.postDelayed(() -> {
            if (done[0]) return;
            done[0] = true;
            m.removeUpdates(ls[0]);
            if (old != null) found(old, asked); else if (asked) send("loc", "error", "none");
        }, 30_000);
    }

    @SuppressWarnings("deprecation")
    private void found(Location l, boolean asked) {
        double la = l.getLatitude(), lo = l.getLongitude();
        new Thread(() -> {
            String name = "";
            try {
                List<Address> a = Geocoder.isPresent() ? new Geocoder(this, Locale.ENGLISH).getFromLocation(la, lo, 1) : null;
                if (a != null && !a.isEmpty()) {
                    Address x = a.get(0);
                    name = x.getLocality() != null ? x.getLocality() : x.getSubAdminArea() != null ? x.getSubAdminArea() : "";
                }
            } catch (IOException | RuntimeException e) { /* internet na ho to app khud qareeb ka sheher dhoondti hai */ }
            send("loc", "lat", la, "lon", lo, "name", name, "quiet", !asked);
        }).start();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        super.onRequestPermissionsResult(code, p, r);
        if (code == LOC) { if (granted(Manifest.permission.ACCESS_COARSE_LOCATION)) find(true); else send("loc", "error", "deny"); }
        if (code == NOTIF) send("info");
    }

    // ================= file =================

    @Override
    protected void onActivityResult(int code, int res, Intent i) {
        super.onActivityResult(code, res, i);
        if (res != RESULT_OK || i == null || i.getData() == null) return;
        try {
            if (code == EXPORT && exportText != null) {
                try (OutputStream o = getContentResolver().openOutputStream(i.getData(), "wt")) {
                    if (o == null) throw new IOException();
                    o.write(exportText.getBytes(StandardCharsets.UTF_8));
                }
                send("toast", "msg", "File saved");
            } else if (code == IMPORT) {
                try (InputStream in = getContentResolver().openInputStream(i.getData())) {
                    if (in == null) throw new IOException();
                    send("import", "data", new String(Store.bytes(in, 8 << 20), StandardCharsets.UTF_8));
                }
            }
        } catch (IOException | RuntimeException e) { send("toast", "msg", "Could not open the file"); }
    }

    // ================= JavaScript yahan se Android ko bulaata hai =================

    final class Bridge {
        private Context c() { return getApplicationContext(); }

        @JavascriptInterface public void ready() {
            h.post(() -> {
                ready = true;
                insets();
                MainActivity.this.ginti(PlayService.state, PlayService.num, PlayService.count, null);
                go(getIntent());
                voice(false);
            });
        }

        @JavascriptInterface public String getState() { return Store.read(c(), Store.STATE); }

        @JavascriptInterface public void saveState(String s) throws IOException { Store.write(c(), Store.STATE, s); }

        @JavascriptInterface public void setAgenda(String s) {
            try { Store.write(c(), Store.AGENDA, s); } catch (IOException e) { send("toast", "msg", "Could not save the alarms"); return; }
            Agenda.scheduleNext(c());
        }

        @JavascriptInterface public void setWall(String s) {
            try { Store.write(c(), WallService.FILE, s); } catch (IOException e) { return; }
            WallService.version++;
        }

        @JavascriptInterface public void wallpaper() {
            h.post(() -> {
                Intent i = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(MainActivity.this, WallService.class));
                try { startActivity(i); } catch (ActivityNotFoundException | SecurityException e) {
                    try { startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); } catch (ActivityNotFoundException | SecurityException x) { send("toast", "msg", "Live wallpapers are not available on this device"); }
                }
            });
        }

        @JavascriptInterface public String info() {
            JSONObject o = new JSONObject();
            try {
                NotificationManager n = c().getSystemService(NotificationManager.class);
                AudioDeviceInfo bt = PlayService.bluetooth(c().getSystemService(AudioManager.class));
                o.put("notif", n.areNotificationsEnabled());
                o.put("exact", Agenda.exactOk(c()));
                o.put("full", Build.VERSION.SDK_INT < 34 || n.canUseFullScreenIntent());
                o.put("battery", c().getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()));
                o.put("voice", Voice.have(c(), voiceMax));
                o.put("bt", bt != null);
                if (bt != null) o.put("btName", String.valueOf(bt.getProductName()));
            } catch (JSONException e) { /* ho nahi sakta */ }
            return o.toString();
        }

        @JavascriptInterface public void ask(String k) {
            h.post(() -> {
                Uri me = Uri.parse("package:" + getPackageName());
                switch (k) {
                    case "notif":
                        if (Build.VERSION.SDK_INT >= 33 && (!Agenda.prefs(c()).getBoolean("askedNotif", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
                            Agenda.prefs(c()).edit().putBoolean("askedNotif", true).apply();
                            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTIF);
                        } else open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                        break;
                    case "exact": if (Build.VERSION.SDK_INT >= 31) open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, me)); break;
                    case "full": if (Build.VERSION.SDK_INT >= 34) open(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, me)); break;
                    case "battery": openBattery(me); break;
                    case "voice": send("toast", "msg", "Preparing the voice"); voice(true); break;
                    default:
                }
            });
        }

        @SuppressLint("BatteryLife")
        private void openBattery(Uri me) { open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me)); }

        @JavascriptInterface public void prepareVoice(int max) { h.post(() -> { voiceMax = Math.max(27, Math.min(200, max)); voice(false); }); }

        @JavascriptInterface public void ginti(int count, int gap, String route) { gintiRemind(count, gap, route, 0, "en"); }

        @JavascriptInterface public void gintiRemind(int count, int gap, String route, int remind, String lang) {
            h.post(() -> Voice.prepare(MainActivity.this, Math.max(count, 27), ok -> {
                if (!ok) { send("toast", "msg", "The voice is not ready yet. Please try again in a moment."); return; }
                startForegroundService(new Intent(MainActivity.this, PlayService.class).setAction("ginti").putExtra("remind", remind).putExtra("lang", lang).putExtra("onset", remind > 0 ? System.currentTimeMillis() + remind * 1000L + 800 : 0).putExtra("count", count).putExtra("gap", gap).putExtra("route", route));
            }));
        }

        @JavascriptInterface public void gintiCtl(String a) { h.post(() -> startService(new Intent(MainActivity.this, PlayService.class).setAction(a))); }

        @JavascriptInterface public void testAlarm(String mode) {
            soon(new Intent(c(), PlayService.class).setAction("alarm").putExtra("title", "Test").putExtra("text", "5:00").putExtra("p", "asr").putExtra("mode", mode).putExtra("dur", 15));
        }

        @JavascriptInterface public void testTahajjud(String data) { soon(new Intent(c(), PlayService.class).setAction("tahajjud").putExtra("text", "").putExtra("data", data)); }

        private void soon(Intent i) {
            PendingIntent p = PendingIntent.getForegroundService(c(), 9, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (Agenda.exactOk(c())) c().getSystemService(AlarmManager.class).setAlarmClock(new AlarmManager.AlarmClockInfo(System.currentTimeMillis() + 5000, p), p);
            else h.postDelayed(() -> startForegroundService(i), 5000);
        }

        @JavascriptInterface public void haptic(int ms) {
            Vibrator v = c().getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(500, ms)), VibrationEffect.DEFAULT_AMPLITUDE));
        }

        @JavascriptInterface public void locate(boolean asked) { h.post(() -> MainActivity.this.locate(asked)); }

        @SuppressWarnings("deprecation")
        @JavascriptInterface public void bars(boolean darkTop, boolean darkNav) {
            h.post(() -> {
                if (Build.VERSION.SDK_INT >= 30) {
                    WindowInsetsController w = getWindow().getInsetsController();
                    int s = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, n = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    if (w != null) w.setSystemBarsAppearance((darkTop ? s : 0) | (darkNav ? n : 0), s | n);
                } else {
                    int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                    web.setSystemUiVisibility(f | (darkTop ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0) | (darkNav ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
                }
            });
        }

        @JavascriptInterface public void exportData(String s) {
            h.post(() -> { exportText = s; pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, "TimerTracker-data.json"), EXPORT); });
        }

        @JavascriptInterface public void importData() { h.post(() -> pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), IMPORT)); }

        private void pick(Intent i, int code) {
            try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); } catch (ActivityNotFoundException e) { send("toast", "msg", "No file app found"); }
        }
    }
}
