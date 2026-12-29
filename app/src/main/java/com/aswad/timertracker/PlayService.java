package com.aswad.timertracker;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/** Jamaat ka alarm aor awaaz wali ginti. App band ho tab bhi chalta hai. */
public class PlayService extends Service {
    interface Ui { void ginti(String state, int n, int count, String msg); }

    static volatile Ui ui;
    static volatile boolean alarmOn;
    static volatile String state = "idle";
    static volatile int num, count;
    static volatile boolean reminding;

    /** Tahajjud: alarm ka data, aakhri baar kab chhua, aor qadam ginte waqt vibration band. */
    static volatile String tahajjud = "{}";
    static volatile boolean hard, still;
    private static volatile long touch;

    static void touched() { touch = SystemClock.elapsedRealtime(); }

    private static final int ID = 1;
    private final Handler h = new Handler(Looper.getMainLooper());
    private AudioManager am;
    private PowerManager.WakeLock wake;

    // ginti
    private Player player;
    private MediaSession session;
    private AudioFocusRequest focus;
    private boolean noisyOn, btOnly;
    private final BroadcastReceiver noisy = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { pause("Bluetooth disconnected. Counter paused."); }
    };

    // alarm
    private MediaPlayer ring;
    private Vibrator vib;
    private String title = "", text = "", prayer = "";

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        Notes.channels(this);
        am = getSystemService(AudioManager.class);
        vib = getSystemService(Vibrator.class);
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "timertracker:play");
        wake.setReferenceCounted(false);
    }

    private void foreground(Notification n) {
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(ID, n);
    }

    static AudioDeviceInfo bluetooth(AudioManager am) {
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == 23 || t == 26 || t == 27) return d; // hearing aid, BLE headset, BLE speaker
        }
        return null;
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null || i.getAction() == null ? "" : i.getAction();
        switch (a) {
            case "ginti":
                if (alarmOn) { foreground(alarmNote(false)); break; }
                startGinti(i);
                break;
            case "alarm":
            case "tahajjud":
                startAlarm(i);
                break;
            case "pause": pause(null); break;
            case "resume": resume(false); break;
            case "repeat": resume(true); break;
            case "stop": stopGinti(null); break;
            case "alarmstop": if (!hard || i.getBooleanExtra("solved", false)) stopAlarm(false); break;
            default:
        }
        if (player == null && !alarmOn) quit();
        return START_NOT_STICKY;
    }

    private void quit() {
        if (wake.isHeld()) wake.release();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    // ================= ginti =================

    private final class Player extends Thread {
        final int n, gap;
        final long onset;
        final int remind;
        final String lang;
        volatile boolean playing = true, dead;
        volatile Timeline line;
        AudioTrack track;
        long base, written, drain; // is flush ke baad kahan se shuru kiya, kahan tak likha

        Player(int n, int gap, long onset, int remind, String lang) { super("ginti"); this.n = n; this.gap = gap; this.onset = onset; this.remind = remind; this.lang = lang; }

        synchronized long pos() {
            if (track == null) return 0;
            return Math.min(written, base + (track.getPlaybackHeadPosition() & 0xffffffffL));
        }

        synchronized void hold() {
            playing = false;
            if (track == null) return;
            track.pause();
            base = pos();
            track.flush();
            written = base;
            drain = 0;
        }

        synchronized void go(boolean again) {
            if (line != null) { base = again ? line.repeatAt(base) : line.resumeAt(base); written = base; }
            playing = true;
            if (track != null) track.play();
            notifyAll();
        }

        synchronized void kill() { dead = true; playing = false; if (track != null) track.pause(); notifyAll(); interrupt(); }

        @Override
        public void run() {
            try {
                Voice.Clips c = Voice.load(PlayService.this, n);
                long lead = Math.max(400, Math.min(3000 + remind * 1000L, onset - System.currentTimeMillis()));
                // yaad dihaani ginti se theek utne second pehle; der ho chuki ho to foran, jagah na bache to nahi
                short[] intro = remind > 0 ? Voice.reminder(PlayService.this, lang, c.rate) : null;
                long at = Math.max(150, lead - remind * 1000L) * c.rate / 1000, first = lead * c.rate / 1000;
                if (intro != null && at + intro.length + c.rate > first) intro = null;
                Timeline t = new Timeline(c.pcm, c.rate, gap, first, intro, at);
                int min = AudioTrack.getMinBufferSize(c.rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
                AudioTrack k = new AudioTrack.Builder()
                    .setAudioAttributes(attrs())
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(c.rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(Math.max(min * 2, c.rate)) // aadha second
                    .setTransferMode(AudioTrack.MODE_STREAM).build();
                AudioDeviceInfo bt = bluetooth(am);
                if (bt != null) k.setPreferredDevice(bt);
                synchronized (this) { track = k; line = t; if (playing) k.play(); }
                short[] buf = new short[c.rate / 20];
                while (!dead) {
                    boolean full;
                    synchronized (this) {
                        while (!playing && !dead) wait();
                        if (dead) break;
                        if (written >= t.total) {
                            long now = SystemClock.elapsedRealtime();
                            if (drain == 0) drain = now + (t.total - pos()) * 1000 / c.rate + 500;
                            if (pos() >= t.total - buf.length || now > drain) break;
                            full = true;
                        }
                        else {
                            int len = (int) Math.min(buf.length, t.total - written);
                            t.fill(written, buf, len);
                            int w = k.write(buf, 0, len, AudioTrack.WRITE_NON_BLOCKING);
                            if (w < 0) throw new IOException("awaaz ruk gayi " + w);
                            written += w;
                            full = w < len;
                        }
                    }
                    if (full) Thread.sleep(20);
                }
                if (!dead) h.post(() -> { if (player == this) stopGinti("Counter completed"); });
            } catch (InterruptedException e) {
                // band kar diya gaya
            } catch (IOException | RuntimeException e) {
                h.post(() -> { if (player == this) { stopGinti("The counter could not play"); Notes.reminder(PlayService.this, "The counter could not play", "Open the app and prepare the voice in Settings."); } });
            } finally {
                synchronized (this) { if (track != null) { track.release(); track = null; } }
            }
        }
    }

    private static AudioAttributes attrs() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }

    private void startGinti(Intent i) {
        if (player != null) endPlayer();
        count = Math.max(1, i.getIntExtra("count", 27));
        num = 0;
        btOnly = "bt".equals(i.getStringExtra("route"));
        foreground(gintiNote("Starting", true));
        if (btOnly && bluetooth(am) == null) {
            Notes.reminder(this, "The counter did not start", "Bluetooth is not connected. You can start it from the app.");
            say("idle", "Bluetooth is not connected");
            return;
        }
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs())
            .setOnAudioFocusChangeListener(f -> { if (f == AudioManager.AUDIOFOCUS_LOSS || f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) pause("Paused because of another sound"); }, h).build();
        if (am.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            Notes.reminder(this, "The counter did not start", "A call or another sound is playing. You can start it from the app.");
            say("idle", "A call or another sound is playing");
            return;
        }
        int gap = Math.max(1, i.getIntExtra("gap", 5));
        wake.acquire(count * (gap + 3) * 1000L + 120_000);
        session = new MediaSession(this, "ginti");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { resume(false); }
            @Override public void onPause() { pause(null); }
            @Override public void onStop() { stopGinti(null); if (!alarmOn) quit(); }
        }, h);
        session.setActive(true);
        registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        noisyOn = true;
        int remind = i.getIntExtra("remind", 0);
        reminding = remind > 0;
        player = new Player(count, gap, i.getLongExtra("onset", 0), remind, i.getStringExtra("lang"));
        say("run", am.getStreamVolume(AudioManager.STREAM_MUSIC) == 0 ? "Media volume is off. Please turn it up." : null);
        update();
        player.start();
        h.post(tick);
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            Player p = player;
            if (p == null) return;
            Timeline t = p.line;
            if (t != null && p.playing) {
                int n = t.numberAt(p.pos());
                if (n != num) { num = n; say("run", null); update(); }
            }
            h.postDelayed(this, 100);
        }
    };

    private final Runnable giveUp = () -> { stopGinti(null); if (!alarmOn) quit(); };

    private void pause(String msg) {
        if (player == null || !player.playing) return;
        player.hold();
        say("pause", msg);
        update();
        h.postDelayed(giveUp, 15 * 60_000);
    }

    private void resume(boolean again) {
        if (player == null || player.playing) return;
        if (btOnly && bluetooth(am) == null) { say("pause", "Bluetooth is not connected"); return; }
        if (am.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { say("pause", "A call or another sound is playing"); return; }
        h.removeCallbacks(giveUp);
        wake.acquire(count * 63_000L);
        player.go(again);
        say("run", null);
        update();
    }

    private void endPlayer() {
        h.removeCallbacks(tick);
        h.removeCallbacks(giveUp);
        if (player != null) { player.kill(); player = null; }
        if (noisyOn) { unregisterReceiver(noisy); noisyOn = false; }
        if (focus != null) { am.abandonAudioFocusRequest(focus); focus = null; }
        if (session != null) { session.setActive(false); session.release(); session = null; }
    }

    private void stopGinti(String msg) {
        boolean was = player != null;
        endPlayer();
        num = 0;
        if (was || msg != null) say("idle", msg);
        if (was && !alarmOn) quit();
    }

    private void say(String s, String msg) {
        state = s;
        Ui u = ui;
        if (u != null) u.ginti(s, num, count, msg);
    }

    private String line(boolean on) { return !on ? "Paused" : num == 0 && reminding ? "Recite Durood Sharif" : "Recite your dua"; }

    private void update() {
        if (session == null || player == null) return;
        boolean on = player.playing;
        session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
            .setState(on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, on ? 1f : 0f).build());
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, "Counter " + num + " / " + count).putString(MediaMetadata.METADATA_KEY_ARTIST, line(on)).build());
        getSystemService(NotificationManager.class).notify(ID, gintiNote(line(on), on));
    }

    private PendingIntent act(String a) {
        return PendingIntent.getService(this, a.hashCode(), new Intent(this, PlayService.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification.Action button(int icon, String t, String a) { return new Notification.Action.Builder(Icon.createWithResource(this, icon), t, act(a)).build(); }

    private Notification gintiNote(String t, boolean on) {
        Notification.MediaStyle st = new Notification.MediaStyle().setShowActionsInCompactView(0, 1);
        if (session != null) st.setMediaSession(session.getSessionToken());
        return Notes.base(this, Notes.GINTI, "Counter " + num + " / " + count, t).setOngoing(true).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_TRANSPORT).setContentIntent(Notes.open(this, "ginti", ""))
            .addAction(on ? button(android.R.drawable.ic_media_pause, "Pause", "pause") : button(android.R.drawable.ic_media_play, "Continue", "resume"))
            .addAction(button(android.R.drawable.ic_menu_close_clear_cancel, "Stop", "stop")).setStyle(st).build();
    }

    // ================= jamaat ka alarm =================

    private final Runnable alarmEnd = () -> { stopAlarm(true); if (player == null) quit(); };

    private Notification alarmNote(boolean loud) {
        Intent f = new Intent(this, hard ? TahajjudActivity.class : AlarmActivity.class).putExtra("title", title).putExtra("text", text).putExtra("p", prayer).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent full = PendingIntent.getActivity(this, 3, f, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Notes.base(this, Notes.ALARM, hard ? "Time for tahajjud" : title + " jamaat", hard ? "Tap here to get up" : text).setOngoing(true).setCategory(Notification.CATEGORY_ALARM).setContentIntent(full);
        if (!hard) b.addAction(button(android.R.drawable.ic_menu_close_clear_cancel, "Stop alarm", "alarmstop"));
        if (loud) b.setFullScreenIntent(full, true);
        return b.build();
    }

    private void startAlarm(Intent i) {
        if (player != null) { endPlayer(); num = 0; say("idle", null); }
        silence();
        hard = "tahajjud".equals(i.getAction());
        still = false;
        touch = 0;
        if (hard) tahajjud = night(i.getStringExtra("data"));
        title = hard ? "Tahajjud" : i.getStringExtra("title");
        text = i.getStringExtra("text");
        prayer = i.getStringExtra("p");
        alarmOn = true;
        foreground(alarmNote(true));
        int dur = hard ? 20 * 60 : Math.max(5, i.getIntExtra("dur", 40));
        wake.acquire(dur * 1000L + 10_000);
        AudioAttributes aa = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        if (!"vibrate".equals(i.getStringExtra("mode"))) {
            int[] types = {RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION};
            for (int t : types) {
                Uri u = RingtoneManager.getActualDefaultRingtoneUri(this, t);
                if (u == null) continue;
                MediaPlayer m = new MediaPlayer();
                try {
                    m.setAudioAttributes(aa);
                    m.setDataSource(this, u);
                    m.setLooping(true);
                    m.prepare();
                    if (hard) m.setVolume(0.2f, 0.2f);
                    m.start();
                    ring = m;
                    break;
                } catch (IOException | RuntimeException e) {
                    m.release();
                }
            }
        }
        buzz();
        if (hard) { louder(); began = SystemClock.elapsedRealtime(); buzzing = true; h.post(ramp); }
        h.postDelayed(alarmEnd, dur * 1000L);
    }

    private void buzz() {
        AudioAttributes aa = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
        if (vib != null && vib.hasVibrator()) vib.vibrate(VibrationEffect.createWaveform(new long[] {0, 700, 500, 700, 1300}, 0), aa);
    }

    private long began;
    private boolean buzzing;
    private int oldVolume = -1;

    /** Awaaz ek minute mein dheere dheere badhti hai. Jab tak banda hal kar raha ho, dheemi rehti hai; ruk jaaye to phir tez. */
    private final Runnable ramp = new Runnable() {
        @Override public void run() {
            if (!alarmOn || !hard) return;
            long now = SystemClock.elapsedRealtime();
            boolean busy = touch > 0 && now - touch < 15_000;
            float v = Math.min(1f, 0.2f + 0.8f * (now - began) / 60_000f) * (busy ? 0.25f : 1f);
            if (ring != null) ring.setVolume(v, v);
            boolean want = !busy && !still;
            if (want && !buzzing) buzz();
            if (!want && buzzing && vib != null) vib.cancel();
            buzzing = want;
            h.postDelayed(this, 500);
        }
    };

    private void louder() {
        try {
            int max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM), v = am.getStreamVolume(AudioManager.STREAM_ALARM), need = Math.round(max * 0.75f);
            if (v < need) { am.setStreamVolume(AudioManager.STREAM_ALARM, need, 0); oldVolume = v; }
        } catch (SecurityException e) { /* phone ne ijaazat nahi di, jo volume hai wahi sahi */ }
    }

    /** Har raat agla paighaam. */
    private String night(String data) {
        try {
            JSONObject o = new JSONObject(data == null ? "{}" : data);
            int n = Agenda.prefs(this).getInt("tahajjud", 0);
            Agenda.prefs(this).edit().putInt("tahajjud", n + 1).apply();
            return o.put("time", o.optString("text")).put("idx", n).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    private void silence() {
        h.removeCallbacks(alarmEnd);
        h.removeCallbacks(ramp);
        if (oldVolume >= 0) {
            try { am.setStreamVolume(AudioManager.STREAM_ALARM, oldVolume, 0); } catch (SecurityException e) { /* rehne do */ }
            oldVolume = -1;
        }
        if (ring != null) { ring.release(); ring = null; }
        if (vib != null) vib.cancel();
    }

    private void stopAlarm(boolean missed) {
        if (!alarmOn) return;
        silence();
        alarmOn = false;
        if (missed) Notes.reminder(this, hard ? "The tahajjud alarm rang for 20 minutes" : title + " jamaat", "It was at " + text);
        hard = false;
    }

    @Override
    public void onDestroy() {
        endPlayer();
        silence();
        alarmOn = false;
        if (!"idle".equals(state)) { num = 0; say("idle", null); }
        if (wake.isHeld()) wake.release();
        super.onDestroy();
    }
}
