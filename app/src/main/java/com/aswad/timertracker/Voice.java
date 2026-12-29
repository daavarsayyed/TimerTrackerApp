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

    private static final String EN = "The counter is about to start. Please recite Durood Shareef.";
    private static final String UR = "کاؤنٹر شروع ہونے والا ہے۔ درود شریف پڑھ لیجیے۔", HI = "काउंटर शुरू होने वाला है। दुरूद शरीफ़ पढ़ लीजिए।";
    private static boolean triedUrdu;

    private static File named(Context c, String id) { return new File(file(c, 1).getParentFile(), id + ".wav"); }

    /** Yaad dihaani ki awaaz; Urdu na bani ho to English, woh bhi na ho to null. */
    static short[] reminder(Context c, String lang, int rate) {
        for (String id : new String[] {"ur".equals(lang) ? "remind_ur" : "remind_en", "remind_en"}) {
            try (InputStream in = new FileInputStream(named(c, id))) {
                int[] r = new int[1];
                short[] s = trim(wav(Store.bytes(in, 8 << 20), r), r[0]);
                return r[0] == rate ? s : resample(s, r[0], rate);
            } catch (IOException e) { /* agli koshish */ }
        }
        return null;
    }

    /** Main thread se bulaao. Number tayyar hon to foran jawaab, baaqi awaazen peeche banti rehti hain. */
    static void prepare(Context ctx, int max, Done done) {
        Context c = ctx.getApplicationContext();
        boolean ready = have(c, max), en = named(c, "remind_en").length() < 100, ur = !triedUrdu && named(c, "remind_ur").length() < 100;
        if (ready) done.run(true);
        if (ready && !en && !ur) return;
        Done end = ready ? ok -> { } : done;
        if (tts != null) { end.run(false); return; }
        Handler h = new Handler(Looper.getMainLooper());
        tts = new TextToSpeech(c, status -> h.post(() -> {
            if (status != TextToSpeech.SUCCESS || tts == null || tts.setLanguage(Locale.US) < 0) { finish(false, end); return; }
            tts.setSpeechRate(0.95f);
            java.util.Set<String> wait = java.util.Collections.synchronizedSet(new java.util.HashSet<>());
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) { tmp(c, id).renameTo(named(c, id)); over(id); }
                @Override public void onError(String id) { over(id); }
                private void over(String id) { wait.remove(id); if (wait.isEmpty()) h.post(() -> finish(have(c, max), end)); }
            });
            wait.add("");
            for (int i = 1; i <= max; i++) if (file(c, i).length() < 100) say(c, String.valueOf(i), String.valueOf(i), wait);
            if (en) say(c, "remind_en", EN, wait);
            if (ur) {
                triedUrdu = true;
                if (tts.setLanguage(new Locale("ur", "PK")) >= 0) say(c, "remind_ur", UR, wait);
                else if (tts.setLanguage(new Locale("hi", "IN")) >= 0) say(c, "remind_ur", HI, wait);
            }
            wait.remove("");
            if (wait.isEmpty()) finish(have(c, max), end);
        }));
        h.postDelayed(() -> { if (tts != null) finish(have(c, max), end); }, 120_000);
    }

    private static void say(Context c, String id, String text, java.util.Set<String> wait) {
        wait.add(id);
        if (tts.synthesizeToFile(text, null, tmp(c, id), id) != TextToSpeech.SUCCESS) wait.remove(id);
    }

    private static File tmp(Context c, String id) { return new File(c.getCacheDir(), "v" + id + ".wav"); }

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
