package com.aswad.timertracker;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

final class Notes {
    static final String ALARM = "alarm", GINTI = "ginti", NOTE = "note";
    static final int GOLD = 0xFFF1C983;

    private Notes() {}

    static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel a = new NotificationChannel(ALARM, "Jamaat ka alarm", NotificationManager.IMPORTANCE_HIGH);
        a.setSound(null, null);
        a.enableVibration(false);
        a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationChannel g = new NotificationChannel(GINTI, "Awaaz wali ginti", NotificationManager.IMPORTANCE_LOW);
        g.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        m.createNotificationChannel(a);
        m.createNotificationChannel(g);
        m.createNotificationChannel(new NotificationChannel(NOTE, "Yaad dihaani", NotificationManager.IMPORTANCE_HIGH));
    }

    static PendingIntent open(Context c, String view, String p) {
        Intent i = new Intent(c, MainActivity.class).putExtra("view", view).putExtra("p", p).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 100 + (view + p).hashCode() % 1000, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Notification.Builder base(Context c, String channel, String title, String text) {
        return new Notification.Builder(c, channel).setSmallIcon(R.drawable.ic_stat).setColor(GOLD).setContentTitle(title).setContentText(text).setVisibility(Notification.VISIBILITY_PUBLIC);
    }

    static void reminder(Context c, String title, String text) {
        channels(c);
        c.getSystemService(NotificationManager.class).notify(1000 + Math.abs(title.hashCode() % 1000), base(c, NOTE, title, text).setAutoCancel(true).setContentIntent(open(c, "aaj", "")).build());
    }
}
