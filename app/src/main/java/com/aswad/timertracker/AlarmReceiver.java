package com.aswad.timertracker;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        for (JSONObject e : Agenda.take(c)) {
            String type = e.optString("type"), title = e.optString("title"), text = e.optString("text");
            if ("note".equals(type)) {
                Notes.reminder(c, title, text);
                continue;
            }
            Intent s = new Intent(c, PlayService.class).setAction(type);
            if ("ginti".equals(type)) {
                s.putExtra("count", e.optInt("count", 27)).putExtra("gap", e.optInt("gap", 5)).putExtra("route", e.optString("route", "any")).putExtra("onset", e.optLong("at") + 1000);
            } else if ("tahajjud".equals(type)) {
                s.putExtra("text", text).putExtra("data", e.toString());
            } else {
                s.putExtra("title", title).putExtra("text", text).putExtra("p", e.optString("p")).putExtra("mode", e.optString("mode", "sound")).putExtra("dur", e.optInt("dur", 40));
            }
            try {
                c.startForegroundService(s);
            } catch (RuntimeException x) {
                Notes.reminder(c, "ginti".equals(type) ? "Ginti shuru nahi ho saki" : "tahajjud".equals(type) ? "Tahajjud ka waqt" : title + " ki jamaat", "ginti".equals(type) ? "App khol kar shuru karo." : text);
            }
        }
        Agenda.scheduleNext(c);
    }
}
