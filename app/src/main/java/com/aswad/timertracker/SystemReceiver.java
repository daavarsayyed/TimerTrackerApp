package com.aswad.timertracker;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Phone restart, app update ya ghadi badalne par sirf aage ka alarm dobara lagta hai. */
public class SystemReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (a == null) return;
        switch (a) {
            case Intent.ACTION_TIME_CHANGED:
                Agenda.clockChanged(c);
                break;
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED":
                Agenda.scheduleNext(c);
                break;
            default:
        }
    }
}
