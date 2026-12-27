package com.aswad.timertracker;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Aane waale waqton ki list. System mein ek waqt par sirf agla alarm lagta hai,
 * is liye waqt badalne par purana alarm bach nahi sakta aor koi alarm do baar nahi bajta.
 */
final class Agenda {
    private Agenda() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("tt", Context.MODE_PRIVATE); }

    private static JSONArray load(Context c) {
        try { return new JSONArray(Store.read(c, Store.AGENDA)); } catch (JSONException e) { return new JSONArray(); }
    }

    private static PendingIntent fire(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, AlarmReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static boolean exactOk(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static synchronized void scheduleNext(Context c) {
        long now = System.currentTimeMillis(), last = prefs(c).getLong("last", 0), from = last > now + 1000 ? now : last;
        JSONArray a = load(c);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = fire(c);
        for (int i = 0; i < a.length(); i++) {
            long at = a.optJSONObject(i) == null ? 0 : a.optJSONObject(i).optLong("at");
            if (at <= from || at <= now) continue;
            if (exactOk(c)) {
                PendingIntent show = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
            return;
        }
        am.cancel(pi);
    }

    /** Jo waqt abhi aaya hai woh do; jo der pehle guzar chuka woh kabhi dobara nahi bajta. */
    static synchronized List<JSONObject> take(Context c) {
        long now = System.currentTimeMillis(), last = prefs(c).getLong("last", 0);
        if (last > now + 1000) last = now - 1000;
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e == null) continue;
            long at = e.optLong("at"), late = now - at;
            if (at > now + 300) break;
            if (at <= last) continue;
            long ok = "ginti".equals(e.optString("type")) ? 60_000 : "alarm".equals(e.optString("type")) ? 180_000 : 600_000;
            if (late <= ok) out.add(e);
        }
        prefs(c).edit().putLong("last", now + 300).commit();
        return out;
    }

    static void clockChanged(Context c) {
        prefs(c).edit().putLong("last", System.currentTimeMillis()).commit();
        scheduleNext(c);
    }
}
