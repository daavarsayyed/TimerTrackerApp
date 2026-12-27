package com.aswad.timertracker;

import android.annotation.TargetApi;
import android.app.KeyguardManager;
import android.app.WallpaperColors;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;
import java.util.ArrayList;
import java.util.List;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Lock screen aor home screen ka live wallpaper. Sirf nazar aane par, minute mein ek baar banta hai. */
public class WallService extends WallpaperService {
    static final String FILE = "wall.json";
    static volatile int version;

    @Override public Engine onCreateEngine() { return new Wall(); }

    private final class Wall extends Engine {
        private final Handler h = new Handler(Looper.getMainLooper());
        private final List<WallPainter.Day> days = new ArrayList<>();
        private WallPainter painter;
        private int pos = 2, seen = -1, phase = -1, w, ht;
        private boolean homeToo;
        private final Runnable tick = this::frame;
        private final BroadcastReceiver change = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { if (isVisible()) frame(); }
        };

        @Override
        public void onCreate(SurfaceHolder s) {
            super.onCreate(s);
            painter = new WallPainter(font("300", "sans-serif-light"), font("600", "sans-serif-medium"), font("700", "sans-serif-medium"));
            IntentFilter f = new IntentFilter(Intent.ACTION_USER_PRESENT);
            f.addAction(Intent.ACTION_SCREEN_ON);
            f.addAction(Intent.ACTION_TIME_CHANGED);
            f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
            registerReceiver(change, f);
        }

        private Typeface font(String weight, String other) {
            try { return Typeface.createFromAsset(getAssets(), "fonts/figtree-" + weight + ".ttf"); } catch (RuntimeException e) { return Typeface.create(other, Typeface.NORMAL); }
        }

        @Override public void onVisibilityChanged(boolean v) { if (v) frame(); else h.removeCallbacks(tick); }
        @Override public void onSurfaceChanged(SurfaceHolder s, int f, int width, int height) { w = width; ht = height; frame(); }
        @Override public void onSurfaceRedrawNeeded(SurfaceHolder s) { frame(); }
        @Override public void onSurfaceDestroyed(SurfaceHolder s) { super.onSurfaceDestroyed(s); h.removeCallbacks(tick); w = 0; }
        @Override public void onDestroy() { super.onDestroy(); h.removeCallbacks(tick); unregisterReceiver(change); }

        private void load() {
            seen = version;
            days.clear();
            try {
                JSONObject o = new JSONObject(Store.read(WallService.this, FILE));
                painter.tz = TimeZone.getTimeZone(o.optString("tz"));
                painter.city = o.optString("city");
                pos = o.optInt("pos", 2);
                homeToo = o.optInt("home", 0) == 1;
                JSONArray a = o.getJSONArray("days"), n;
                for (int i = 0; i < a.length(); i++) {
                    JSONObject x = a.getJSONObject(i);
                    WallPainter.Day d = new WallPainter.Day();
                    n = x.getJSONArray("t");
                    d.sahar = n.getLong(0); d.sunrise = n.getLong(1); d.sunset = n.getLong(2);
                    for (int k = 0; k < 5; k++) {
                        d.start[k] = x.getJSONArray("s").getLong(k);
                        d.jamaat[k] = x.getJSONArray("j").getLong(k);
                        d.name[k] = x.getJSONArray("n").getString(k);
                    }
                    d.fajr = d.start[0]; d.noon = d.start[1]; d.asr = d.start[2]; d.maghrib = d.start[3]; d.isha = d.start[4];
                    days.add(d);
                }
            } catch (JSONException e) { days.clear(); }
        }

        private boolean card() {
            if (isPreview() || homeToo) return true;
            if (Build.VERSION.SDK_INT >= 34 && getWallpaperFlags() == 2) return true; // sirf lock screen
            return getSystemService(KeyguardManager.class).isKeyguardLocked();
        }

        private void frame() {
            h.removeCallbacks(tick);
            if (w == 0) return;
            if (seen != version) load();
            long now = System.currentTimeMillis();
            SurfaceHolder s = getSurfaceHolder();
            Canvas c = null;
            try {
                c = s.lockCanvas();
                if (c != null) painter.draw(c, w, ht, days, now, card(), pos, getResources().getDisplayMetrics().density);
            } catch (IllegalStateException e) {
                c = null; // surface abhi tayyar nahi
            } finally {
                if (c != null) try { s.unlockCanvasAndPost(c); } catch (IllegalStateException e) { /* surface chala gaya */ }
            }
            int ph = WallPainter.phase(WallPainter.today(days, now), now);
            if (ph != phase) { phase = ph; if (Build.VERSION.SDK_INT >= 27) notifyColorsChanged(); }
            if (isVisible()) h.postDelayed(tick, 60_000 - now % 60_000 + 50);
        }

        @TargetApi(27)
        @Override public WallpaperColors onComputeColors() { return new WallpaperColors(Color.valueOf(WallPainter.sky(Math.max(0, phase))), null, null); }
    }
}
