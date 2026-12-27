package com.aswad.timertracker;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;

/** Tahajjud ka alarm: hisaab aor qadam poore hone par hi band hota hai. */
public class TahajjudActivity extends Activity implements SensorEventListener {
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Steps steps = new Steps();
    private WebView web;
    private boolean solved, ready, walking;
    private final Runnable watch = new Runnable() {
        @Override public void run() { if (!PlayService.alarmOn && !solved) finish(); else h.postDelayed(this, 700); }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        load();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void load() {
        solved = ready = walking = false;
        getSystemService(SensorManager.class).unregisterListener(this);
        if (web != null) web.destroy();
        web = new WebView(this);
        web.setBackgroundColor(0xFF050917);
        web.getSettings().setJavaScriptEnabled(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Alarm");
        setContentView(web);
        hideBars();
        web.loadUrl("file:///android_asset/www/tahajjud.html");
        // screen kisi wajeh se na khule to alarm phir bhi band ho sake
        h.postDelayed(() -> {
            if (ready || isFinishing()) return;
            Button x = new Button(this);
            x.setText("Alarm band karo");
            x.setOnClickListener(v -> { stopAlarm(); finish(); });
            setContentView(x);
        }, 10_000);
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = web.getWindowInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }

    /** Pichhle alarm ki khuli reh gayi screen naye alarm par shuru se chalti hai. */
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (solved && PlayService.alarmOn) load(); }

    @Override protected void onResume() { super.onResume(); h.removeCallbacks(watch); h.post(watch); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(watch); }

    @Override
    protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        getSystemService(SensorManager.class).unregisterListener(this);
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (solved) super.onBackPressed(); }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (!solved && (k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_MUTE)) return true;
        return super.dispatchKeyEvent(e);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (walking && steps.add(e.values[0], e.values[1], e.values[2], e.timestamp / 1_000_000)) web.evaluateJavascript("window.onStep&&onStep()", null);
    }

    @Override public void onAccuracyChanged(Sensor s, int a) {}

    private void stopAlarm() { startService(new Intent(this, PlayService.class).setAction("alarmstop").putExtra("solved", true)); }

    final class Bridge {
        @JavascriptInterface public String data() { return PlayService.tahajjud; }
        @JavascriptInterface public void ready() { h.post(() -> ready = true); }
        @JavascriptInterface public void active() { PlayService.touched(); }

        @JavascriptInterface public boolean startSteps() {
            SensorManager m = getSystemService(SensorManager.class);
            Sensor s = m.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (s == null) return false;
            PlayService.still = true;
            walking = true;
            return m.registerListener(TahajjudActivity.this, s, SensorManager.SENSOR_DELAY_GAME, h);
        }

        @JavascriptInterface public void done() {
            h.post(() -> {
                solved = true;
                walking = false;
                getSystemService(SensorManager.class).unregisterListener(TahajjudActivity.this);
                stopAlarm();
            });
        }

        @JavascriptInterface public void close() { h.post(TahajjudActivity.this::finish); }

        @JavascriptInterface public void haptic(int ms) {
            Vibrator v = getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(500, ms)), VibrationEffect.DEFAULT_AMPLITUDE));
        }
    }
}
