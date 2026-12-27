package com.aswad.timertracker;

import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import java.util.Calendar;
import java.util.List;
import java.util.Random;
import java.util.TimeZone;

/** App ki pehli screen ka manzar, wallpaper ke liye. Sirf waqt leta hai aor tasveer banata hai. */
final class WallPainter {
    static final class Day {
        long sahar, sunrise, sunset, fajr, noon, asr, maghrib, isha;
        long[] start = new long[5], jamaat = new long[5];
        String[] name = new String[5];
    }

    static final class Next { Day day; int p; boolean jamaat; long at; }

    static final int NIGHT = 0, FAJR = 1, MORNING = 2, ZUHAR = 3, ASR = 4, MAGHRIB = 5;
    private static final int[][] SKY = {
        {0xFF070D22, 0xFF14214A, 0xFF33457F, 0xFF0A1129, 0xFF050917}, {0xFF101C45, 0xFF4A4A86, 0xFFE39A84, 0xFF1B2350, 0xFF0B1230},
        {0xFF1B5588, 0xFF4C93C4, 0xFFCFE3E6, 0xFF1D4C6C, 0xFF0F3049}, {0xFF154C84, 0xFF3E86BE, 0xFFB9DBE6, 0xFF1A4A6E, 0xFF0C2E4A},
        {0xFF5E2917, 0xFFB05A27, 0xFFF2B768, 0xFF6B2F16, 0xFF3B180C}, {0xFF231847, 0xFF852D59, 0xFFF48C5C, 0xFF3C1A44, 0xFF1C0D2B}};
    private static final int WHITE = 0xFFFFFFFF, SOFT = 0xFFD5DCF0, GOLD = 0xFFFFE0A6;

    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Typeface light, semi, bold;
    TimeZone tz = TimeZone.getDefault();
    String city = "";

    WallPainter(Typeface light, Typeface semi, Typeface bold) { this.light = light; this.semi = semi; this.bold = bold; }

    static Day today(List<Day> days, long now) {
        Day d = null;
        for (Day x : days) if (d == null || x.noon - 43_200_000L <= now) d = x;
        return d;
    }

    static int phase(Day d, long now) {
        if (d == null || now < d.fajr || now >= d.isha) return NIGHT;
        return now < d.sunrise ? FAJR : now < d.noon ? MORNING : now < d.asr ? ZUHAR : now < d.maghrib ? ASR : MAGHRIB;
    }

    static Next next(List<Day> days, long now) {
        Next n = null;
        for (Day d : days) for (int i = 0; i < 5; i++) {
            boolean j = d.jamaat[i] > 0;
            long at = j ? d.jamaat[i] : d.start[i];
            if (at > now && (n == null || at < n.at)) { n = new Next(); n.day = d; n.p = i; n.jamaat = j; n.at = at; }
        }
        return n;
    }

    static int sky(int phase) { return SKY[phase][0]; }

    String clock(long ms) {
        Calendar c = Calendar.getInstance(tz);
        c.setTimeInMillis(ms);
        int h = c.get(Calendar.HOUR), m = c.get(Calendar.MINUTE);
        return (h == 0 ? 12 : h) + (m < 10 ? ":0" : ":") + m;
    }

    static String left(long ms) {
        long m = Math.max(0, (ms + 59_999) / 60_000), h = m / 60;
        return (h > 0 ? h + (h > 1 ? " ghante " : " ghanta ") : "") + (m % 60 > 0 || h == 0 ? m % 60 + " minute" : "");
    }

    /** pos: 0 oopar, 1 beech, 2 neeche */
    void draw(Canvas c, int w, int h, List<Day> days, long now, boolean card, int pos, float density) {
        Day d = today(days, now);
        int ph = phase(d, now);
        scene(c, w, h, ph, d == null ? 0.5f : (now - d.sunrise) / (float) (d.sunset - d.sunrise));
        if (!card) return;
        Next n = next(days, now);
        boolean wide = w > h;
        float bw = wide ? 760 : 352, bh = wide ? 262 : 414;
        float k = Math.min(wide ? w * 0.86f / bw : w * 0.9f / bw, h * (wide ? 0.5f : 0.52f) / bh);
        k = Math.min(k, density * 1.5f);
        float free = h - bh * k, y = pos == 0 ? free * 0.32f : pos == 1 ? free * 0.6f : free * 0.86f;
        c.save();
        c.translate((w - bw * k) / 2, y);
        c.scale(k, k);
        p.setShader(null);
        p.setStyle(Paint.Style.FILL);
        p.setColor(0x9E060B1E);
        c.drawRoundRect(new RectF(0, 0, bw, bh), 28, 28, p);
        if (n == null) {
            text(c, "Waqt taaza karne ke liye TimerTracker kholo", bw / 2, bh / 2, 17, WHITE, semi, Paint.Align.CENTER);
        } else if (wide) {
            head(c, n, now, 372, 40);
            line(c, 378, 22, 378, bh - 22);
            list(c, n, 392, 368, 14);
        } else {
            head(c, n, now, bw, 0);
            list(c, n, 0, bw, 172);
        }
        c.restore();
    }

    private void text(Canvas c, String s, float x, float y, float size, int color, Typeface f, Paint.Align a) {
        p.setTypeface(f);
        p.setTextSize(size);
        p.setTextAlign(a);
        p.setColor(color);
        c.drawText(s, x, y, p);
    }

    private void line(Canvas c, float x, float y, float x2, float y2) {
        p.setColor(0x38FFFFFF);
        p.setStrokeWidth(1);
        c.drawLine(x, y, x2, y2, p);
    }

    private void head(Canvas c, Next n, long now, float w, float y) {
        long s = n.day.start[n.p], j = n.day.jamaat[n.p];
        text(c, n.day.name[n.p], 20, y + 36, 25, WHITE, bold, Paint.Align.LEFT);
        text(c, city, w - 20, y + 34, 14, SOFT, semi, Paint.Align.RIGHT);
        float m = w / 2;
        text(c, "Namaaz ka waqt", 20, y + 63, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, clock(s), 18, y + 113, 53, WHITE, light, Paint.Align.LEFT);
        text(c, "Jamaat", m + 16, y + 63, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, j > 0 ? clock(j) : "--", m + 14, y + 113, 53, GOLD, light, Paint.Align.LEFT);
        line(c, m, y + 54, m, y + 116);
        text(c, now < s ? "Waqt shuru hone mein " + left(s - now) : "Jamaat mein " + left(n.at - now), 20, y + 147, 16, WHITE, semi, Paint.Align.LEFT);
        if (y == 0) line(c, 20, 164, w - 20, 164);
    }

    private void list(Canvas c, Next n, float x, float w, float y) {
        float a = x + w - 118, b = x + w - 46;
        text(c, "Waqt", a, y + 16, 13, SOFT, semi, Paint.Align.CENTER);
        text(c, "Jamaat", b, y + 16, 13, SOFT, semi, Paint.Align.CENTER);
        y += 24;
        for (int i = 0; i < 5; i++, y += 35) {
            if (i == n.p) {
                p.setColor(0x2EF1C983);
                c.drawRoundRect(new RectF(x + 9, y, x + w - 9, y + 35), 12, 12, p);
            }
            long j = n.day.jamaat[i];
            text(c, n.day.name[i], x + 20, y + 24, 18, WHITE, semi, Paint.Align.LEFT);
            text(c, clock(n.day.start[i]), a, y + 24.5f, 20, WHITE, light, Paint.Align.CENTER);
            text(c, j > 0 ? clock(j) : "--", b, y + 24.5f, 20, GOLD, bold, Paint.Align.CENTER);
        }
        text(c, "Sahar khatm " + clock(n.day.sahar), x + 20, y + 24, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, "Fajr khatm " + clock(n.day.sunrise), x + w - 20, y + 24, 14, SOFT, semi, Paint.Align.RIGHT);
    }

    // ================= manzar =================

    private static void dome(Path t, float x, float y, float r) {
        t.moveTo(x - r, y);
        t.cubicTo(x - r * 1.18f, y - r * 0.75f, x - r * 0.42f, y - r * 1.12f, x, y - r * 1.62f);
        t.cubicTo(x + r * 0.42f, y - r * 1.12f, x + r * 1.18f, y - r * 0.75f, x + r, y);
        t.close();
    }

    private static void poly(Path t, float... v) {
        t.moveTo(v[0], v[1]);
        for (int i = 2; i < v.length; i += 2) t.lineTo(v[i], v[i + 1]);
        t.close();
    }

    private static void minar(Path t, float x, float y, float h, float w) {
        poly(t, x - w, y, x - w, y - h, x - w * 1.7f, y - h, x - w * 1.7f, y - h - 5, x + w * 1.7f, y - h - 5, x + w * 1.7f, y - h, x + w, y - h, x + w, y);
        poly(t, x - w * 0.8f, y - h - 5, x - w * 0.8f, y - h - 20, x, y - h - 38, x + w * 0.8f, y - h - 20, x + w * 0.8f, y - h - 5);
    }

    private void scene(Canvas c, int w, int h, int ph, float f) {
        int[] s = SKY[ph];
        float u = Math.min(w, h) / 400f;
        p.setStyle(Paint.Style.FILL);
        p.setColor(WHITE);
        p.setShader(new LinearGradient(0, 0, 0, h, new int[] {s[0], s[1], s[2]}, new float[] {0, 0.6f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(null);
        if (ph == NIGHT || ph == FAJR || ph == MAGHRIB) {
            Random r = new Random(7);
            for (int i = 0; i < 130; i++) {
                float x = r.nextFloat() * w, y = r.nextFloat() * h * 0.72f, q = (0.4f + r.nextFloat() * 1.2f) * u;
                p.setColor(((int) ((ph == MAGHRIB ? 90 : 215) * (0.25f + 0.75f * r.nextFloat())) << 24) | 0xFFFFFF);
                c.drawCircle(x, y, q, p);
            }
        }
        if (ph == NIGHT || ph == FAJR) {
            float x = w * 0.82f, y = h * 0.09f + 20 * u;
            Path m = new Path();
            float r = 21 * u;
            m.moveTo(x + 6 * u, y - 20 * u);
            m.arcTo(new RectF(x - r, y - r, x + r, y + r), -73, -258, false);
            m.arcTo(new RectF(x + 1 * u, y - 22 * u, x + 33 * u, y + 10 * u), 99, 163, false);
            m.close();
            p.setColor(0xFFFBEFD2);
            c.drawPath(m, p);
        } else if (f >= 0 && f <= 1) {
            float x = w * (0.1f + 0.8f * f), y = h * (0.66f - 0.32f * (float) Math.sin(Math.PI * f)), g = 100 * u;
            p.setColor(WHITE);
            p.setShader(new RadialGradient(x, y, g, 0xB0FFF3CF, 0x00FFF3CF, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, g, p);
            p.setShader(null);
            p.setColor(0xFFFFF6DC);
            c.drawCircle(x, y, 19 * u, p);
        }
        float k = w > h ? w / 780f : w / 470f, cx = w > h ? 400 : 432;
        c.save();
        c.translate(w / 2f - cx * k, h - 360 * k);
        c.scale(k, k);
        Path a = new Path();
        a.moveTo(0, 300);
        a.cubicTo(120, 262, 210, 290, 320, 276);
        a.cubicTo(430, 262, 560, 250, 660, 272);
        a.cubicTo(760, 294, 760, 268, 800, 258);
        a.lineTo(800, 362);
        a.lineTo(0, 362);
        a.close();
        p.setColor((s[3] & 0xFFFFFF) | 0x80000000);
        c.drawPath(a, p);
        c.save();
        c.translate(112, 66);
        c.scale(0.8f, 0.8f);
        p.setColor(s[3]);
        Path b = new Path();
        poly(b, 300, 330, 300, 292, 500, 292, 500, 330);
        c.drawPath(b, p);
        float[][] ds = {{400, 293, 36}, {336, 293, 19}, {464, 293, 19}};
        for (float[] q : ds) { b = new Path(); dome(b, q[0], q[1], q[2]); c.drawPath(b, p); }
        for (float x : new float[] {282, 518}) { b = new Path(); minar(b, x, 330, 84, 6); c.drawPath(b, p); }
        b = new Path();
        poly(b, 399, 237, 399, 221, 401, 221, 401, 237);
        c.drawPath(b, p);
        c.restore();
        a = new Path();
        a.moveTo(0, 326);
        a.cubicTo(140, 300, 260, 330, 400, 318);
        a.cubicTo(540, 306, 660, 306, 800, 328);
        a.lineTo(800, 362);
        a.lineTo(0, 362);
        a.close();
        p.setColor(s[4]);
        c.drawPath(a, p);
        c.restore();
    }
}
