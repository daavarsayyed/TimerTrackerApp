package com.aswad.timertracker;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Locale;

/** Number ki awaazen ek baar phone par bana kar rakh li jaati hain. Uske baad internet ya engine ki zaroorat nahi. */
final class Voice {
    interface Done { void run(boolean ok); }

    static final class Clips { int rate; short[][] pcm; }

    private static TextToSpeech tts;

    private Voice() {}

    private static File file(Context c, int n) {
        File d = new File(c.getFilesDir(), "voice1");
        d.mkdirs();
        return new File(d, n + ".wav");
    }

    static boolean have(Context c, int max) {
        for (int i = 1; i <= max; i++) if (file(c, i).length() < 100) return false;
        return true;
    }

    /** Main thread se bulaao. */
    static void prepare(Context ctx, int max, Done done) {
        Context c = ctx.getApplicationContext();
        if (have(c, max)) { done.run(true); return; }
        if (tts != null) { done.run(false); return; }
        Handler h = new Handler(Looper.getMainLooper());
        tts = new TextToSpeech(c, status -> h.post(() -> {
            if (status != TextToSpeech.SUCCESS || tts == null || tts.setLanguage(Locale.US) < 0) { finish(false, done); return; }
            tts.setSpeechRate(0.95f);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) {
                    int n = Integer.parseInt(id);
                    boolean ok = tmp(c, n).renameTo(file(c, n));
                    if (n == max || !ok) h.post(() -> finish(have(c, max), done));
                }
                @Override public void onError(String id) { h.post(() -> finish(false, done)); }
            });
            for (int i = 1; i <= max; i++) {
                if (i < max && file(c, i).length() >= 100) continue;
                if (tts.synthesizeToFile(String.valueOf(i), null, tmp(c, i), String.valueOf(i)) != TextToSpeech.SUCCESS) { finish(false, done); return; }
            }
        }));
        h.postDelayed(() -> { if (tts != null) finish(have(c, max), done); }, 120_000);
    }

    private static File tmp(Context c, int n) { return new File(c.getCacheDir(), "v" + n + ".wav"); }

    private static void finish(boolean ok, Done done) {
        if (tts == null) return;
        tts.shutdown();
        tts = null;
        done.run(ok);
    }

    static Clips load(Context c, int max) throws IOException {
        Clips o = new Clips();
        o.pcm = new short[max][];
        for (int i = 1; i <= max; i++) {
            byte[] b;
            try (InputStream in = new FileInputStream(file(c, i))) { b = Store.bytes(in, 4 << 20); }
            int[] rate = new int[1];
            short[] s = trim(wav(b, rate), rate[0]);
            if (o.rate == 0) o.rate = rate[0];
            o.pcm[i - 1] = rate[0] == o.rate ? s : resample(s, rate[0], o.rate);
        }
        return o;
    }

    private static int le(byte[] b, int p, int n) {
        int v = 0;
        for (int i = 0; i < n; i++) v |= (b[p + i] & 255) << (8 * i);
        return v;
    }

    /** 16 bit PCM WAV parhta hai; jin engines ka header adhoora ho unhen bhi sambhalta hai. */
    static short[] wav(byte[] b, int[] rate) throws IOException {
        int p = 12, ch = 1, bits = 16, at = -1, len = 0;
        while (p + 8 <= b.length) {
            String id = new String(b, p, 4, "US-ASCII");
            int n = le(b, p + 4, 4);
            if (id.equals("fmt ")) { ch = le(b, p + 10, 2); rate[0] = le(b, p + 12, 4); bits = le(b, p + 22, 2); }
            if (id.equals("data")) { at = p + 8; len = n <= 0 || n > b.length - at ? b.length - at : n; break; }
            if (n < 0) break;
            p += 8 + n + (n & 1);
        }
        if (at < 0 || bits != 16 || ch < 1 || rate[0] < 4000) throw new IOException("awaaz ki file theek nahi");
        short[] s = new short[len / 2 / ch];
        for (int i = 0; i < s.length; i++) s[i] = (short) le(b, at + i * 2 * ch, 2);
        return s;
    }

    /** Aage peeche ki khaamoshi kaat kar awaaz saaf aor buland karta hai, taake gap poora 5 second ka ho. */
    static short[] trim(short[] s, int rate) throws IOException {
        int peak = 0, a = 0, z = s.length - 1;
        for (short v : s) peak = Math.max(peak, Math.abs((int) v));
        if (peak < 200) throw new IOException("awaaz khaali hai");
        int th = Math.max(150, peak / 50);
        while (Math.abs((int) s[a]) < th) a++;
        while (Math.abs((int) s[z]) < th) z--;
        a = Math.max(0, a - rate / 100);
        z = Math.min(s.length, z + rate / 20);
        short[] o = Arrays.copyOfRange(s, a, z);
        float k = Math.min(4f, 30000f / peak);
        for (int i = 0; i < o.length; i++) o[i] = (short) (o[i] * k);
        return o;
    }

    private static short[] resample(short[] s, int from, int to) {
        short[] o = new short[(int) ((long) s.length * to / from)];
        for (int i = 0; i < o.length; i++) o[i] = s[(int) Math.min(s.length - 1, (long) i * from / to)];
        return o;
    }
}
