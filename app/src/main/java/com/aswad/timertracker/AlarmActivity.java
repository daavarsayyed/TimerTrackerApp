package com.aswad.timertracker;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Lock screen par poora alarm. */
public class AlarmActivity extends Activity {
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable watch = new Runnable() {
        @Override public void run() { if (!PlayService.alarmOn) finish(); else h.postDelayed(this, 400); }
    };

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        draw(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); draw(i); }
    @Override protected void onResume() { super.onResume(); h.post(watch); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(watch); }

    private TextView label(String t, float sp, String font, int alpha) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor((alpha << 24) | 0xFFFFFF);
        v.setTypeface(Typeface.create(font, Typeface.NORMAL));
        v.setGravity(Gravity.CENTER);
        return v;
    }

    private Button button(String t, int bg, int fg, int height) {
        Button v = new Button(this);
        v.setText(t);
        v.setAllCaps(false);
        v.setTextSize(20);
        v.setTextColor(fg);
        v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        GradientDrawable g = new GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(dp(22));
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33000000), g, null));
        v.setStateListAnimator(null);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(height));
        p.topMargin = dp(12);
        v.setLayoutParams(p);
        return v;
    }

    private void draw(Intent i) {
        String p = i.getStringExtra("p") == null ? "" : i.getStringExtra("p");
        int[] c;
        switch (p) {
            case "fajr": c = new int[] {0xFF101C45, 0xFF4A4A86, 0xFFA8665E}; break;
            case "zuhar": c = new int[] {0xFF154C84, 0xFF2F77AF, 0xFF2A6A92}; break;
            case "asr": c = new int[] {0xFF5E2917, 0xFFA04E20, 0xFFB2652B}; break;
            case "maghrib": c = new int[] {0xFF231847, 0xFF852D59, 0xFFB5563F}; break;
            default: c = new int[] {0xFF070D22, 0xFF14214A, 0xFF33457F};
        }
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_HORIZONTAL);
        l.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, c));
        l.setPadding(dp(28), dp(72), dp(28), dp(52));
        View gap = new View(this), gap2 = new View(this);
        l.addView(gap, new LinearLayout.LayoutParams(1, 0, 1));
        l.addView(label("Jamaat ka waqt ho gaya", 19, "sans-serif-medium", 0xF2));
        l.addView(label(i.getStringExtra("title"), 52, "sans-serif-light", 0xFF));
        l.addView(label(i.getStringExtra("text"), 104, "sans-serif-thin", 0xFF));
        l.addView(gap2, new LinearLayout.LayoutParams(1, 0, 2));
        Button stop = button("Alarm band karo", 0xFFF1C983, 0xFF1B1404, 84), open = button("Section kholo", 0x33FFFFFF, 0xFFFFFFFF, 60);
        stop.setOnClickListener(v -> { stopAlarm(); finish(); });
        open.setOnClickListener(v -> {
            stopAlarm();
            Intent m = new Intent(this, MainActivity.class).putExtra("view", "sections").putExtra("p", p).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (Build.VERSION.SDK_INT >= 26) getSystemService(KeyguardManager.class).requestDismissKeyguard(this, null);
            startActivity(m);
            finish();
        });
        l.addView(stop);
        l.addView(open);
        setContentView(l);
    }

    private void stopAlarm() { startService(new Intent(this, PlayService.class).setAction("alarmstop")); }
}
