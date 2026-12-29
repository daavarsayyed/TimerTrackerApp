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
    /** aasmaan x4, door, qareeb, patthar roshan, darmiyana, saaya, paani x2, roshni */
    private static final int[][] SKY = {
        {0xFF050A1C, 0xFF0F1B42, 0xFF263A78, 0xFF4A5FA3, 0xFF24356B, 0xFF121D44, 0xFF8EA2DA, 0xFF46599A, 0xFF161F48, 0xFF1A2959, 0xFF060B1E, 0xFFFFD58A},
        {0xFF0E1840, 0xFF3A3E7C, 0xFFA4708F, 0xFFF0B08F, 0xFF5A5688, 0xFF2C2D60, 0xFFE9C3C4, 0xFF8D7AA6, 0xFF2C2A5C, 0xFF6C5479, 0xFF151A3F, 0xFFFFD9A0},
        {0xFF14497C, 0xFF3B86BC, 0xFF8FC3DF, 0xFFE4EFE9, 0xFF7FAFC9, 0xFF3F7898, 0xFFFFFFFF, 0xFFC4DAE6, 0xFF5F8CA9, 0xFF7FB4CD, 0xFF1B4F70, 0xFFFFF3CF},
        {0xFF0F3F74, 0xFF2F7BB8, 0xFF7DBADD, 0xFFD6EAF0, 0xFF76A9C8, 0xFF38719A, 0xFFFFFFFF, 0xFFC2D8E6, 0xFF5786A8, 0xFF71ABCB, 0xFF154767, 0xFFFFF6DC},
        {0xFF4B1F12, 0xFFA34E20, 0xFFE08F42, 0xFFFBD08A, 0xFFB5662F, 0xFF6E3015, 0xFFFFE6BC, 0xFFD9924F, 0xFF6A2C13, 0xFFC87A3A, 0xFF3D170A, 0xFFFFE9B5},
        {0xFF1B143C, 0xFF6E2657, 0xFFD65C57, 0xFFFFB07A, 0xFF7A2F5E, 0xFF3D1842, 0xFFFFC4A2, 0xFFB2577A, 0xFF3A163F, 0xFFA04664, 0xFF1C0C2A, 0xFFFFD08A}};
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
        return (h > 0 ? h + " hr" : "") + (h > 0 && m % 60 > 0 ? " " : "") + (m % 60 > 0 || h == 0 ? m % 60 + " min" : "");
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
        // card: neeche motaai, oopar roshan kinaara
        p.setColor(0x50030614);
        c.drawRoundRect(new RectF(-4, 6, bw + 4, bh + 16), 32, 32, p);
        p.setColor(0xD0050918);
        c.drawRoundRect(new RectF(0, 7, bw, bh + 7), 28, 28, p);
        lin(0, 0, 0, bh, new int[] {0x99E2EAFF, 0x30A9BBEE, 0x10000000}, new float[] {0, 0.12f, 1});
        c.drawRoundRect(new RectF(0, 0, bw, bh), 28, 28, p);
        lin(0, 0, 0, bh, new int[] {0xC8283A72, 0xD20B1230}, new float[] {0, 1});
        c.drawRoundRect(new RectF(1.2f, 1.6f, bw - 1.2f, bh), 27, 27, p);
        p.setShader(null);
        if (n == null) {
            text(c, "Open TimerTracker to update the times", bw / 2, bh / 2, 17, WHITE, semi, Paint.Align.CENTER);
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
        if (size > 24) { p.setColor(0x8C02040E); c.drawText(s, x, y + size * 0.045f, p); }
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
        text(c, "Prayer time", 20, y + 63, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, clock(s), 18, y + 113, 53, WHITE, light, Paint.Align.LEFT);
        text(c, "Jamaat", m + 16, y + 63, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, j > 0 ? clock(j) : "--", m + 14, y + 113, 53, GOLD, light, Paint.Align.LEFT);
        line(c, m, y + 54, m, y + 116);
        text(c, now < s ? "Starts in " + left(s - now) : "Jamaat in " + left(n.at - now), 20, y + 147, 16, WHITE, semi, Paint.Align.LEFT);
        if (y == 0) line(c, 20, 164, w - 20, 164);
    }

    private void list(Canvas c, Next n, float x, float w, float y) {
        float a = x + w - 118, b = x + w - 46;
        text(c, "Time", a, y + 16, 13, SOFT, semi, Paint.Align.CENTER);
        text(c, "Jamaat", b, y + 16, 13, SOFT, semi, Paint.Align.CENTER);
        y += 24;
        for (int i = 0; i < 5; i++, y += 35) {
            if (i == n.p) {
                p.setColor(0xB0130D04);
                c.drawRoundRect(new RectF(x + 9, y + 3, x + w - 9, y + 37), 12, 12, p);
                lin(0, y, 0, y + 35, new int[] {0xFF6B5628, 0xFF3A2D12}, new float[] {0, 1});
                c.drawRoundRect(new RectF(x + 9, y, x + w - 9, y + 35), 12, 12, p);
                p.setShader(null);
            }
            long j = n.day.jamaat[i];
            text(c, n.day.name[i], x + 20, y + 24, 18, WHITE, semi, Paint.Align.LEFT);
            text(c, clock(n.day.start[i]), a, y + 24.5f, 20, WHITE, light, Paint.Align.CENTER);
            text(c, j > 0 ? clock(j) : "--", b, y + 24.5f, 20, GOLD, bold, Paint.Align.CENTER);
        }
        text(c, "Sehri ends " + clock(n.day.sahar), x + 20, y + 24, 14, SOFT, semi, Paint.Align.LEFT);
        text(c, "Fajr ends " + clock(n.day.sunrise), x + w - 20, y + 24, 14, SOFT, semi, Paint.Align.RIGHT);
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

    private void lin(float x, float y, float x2, float y2, int[] c, float[] at) { p.setColor(WHITE); p.setShader(new LinearGradient(x, y, x2, y2, c, at, Shader.TileMode.CLAMP)); }

    private void rad(float x, float y, float r, int[] c, float[] at) { p.setColor(WHITE); p.setShader(new RadialGradient(x, y, r, c, at, Shader.TileMode.CLAMP)); }

    private void fill(Canvas c, float... v) { Path t = new Path(); poly(t, v); c.drawPath(t, p); }

    private void flat(int color) { p.setShader(null); p.setColor(color); }

    private void gumbad(Canvas c, int[] s, float x, float y, float r) {
        flat(s[8]);
        c.drawOval(new RectF(x - r, y - r * 0.12f, x + r, y + r * 0.24f), p);
        Path t = new Path();
        dome(t, x, y, r);
        rad(x - r * 0.35f, y - r * 0.95f, r * 1.75f, new int[] {s[6], s[7], s[8]}, new float[] {0, 0.45f, 1});
        c.drawPath(t, p);
        rad(x - r * 0.4f, y - r * 0.95f, r * 0.5f, new int[] {0xB0FFFFFF, 0x00FFFFFF}, new float[] {0, 1});
        c.drawCircle(x - r * 0.4f, y - r * 0.85f, r * 0.5f, p);
        flat(0xFFF0C46F);
        c.drawRect(x - Math.max(0.7f, r * 0.03f), y - r * 2, x + Math.max(0.7f, r * 0.03f), y - r * 1.58f, p);
        flat(0xFFFFE3A3);
        c.drawCircle(x, y - r * 1.8f, Math.max(1.6f, r * 0.085f), p);
    }

    private void minar(Canvas c, int[] s, float x, float y, float h, float w) {
        int[] k = {s[7], s[6], s[7], s[8]};
        float[] at = {0, 0.3f, 0.65f, 1};
        lin(x - w, 0, x + w, 0, k, at);
        fill(c, x - w, y, x - w * 0.82f, y - h, x + w * 0.82f, y - h, x + w, y);
        fill(c, x - w * 0.7f, y - h, x - w * 0.62f, y - h - 22, x + w * 0.62f, y - h - 22, x + w * 0.7f, y - h);
        lin(x - w * 1.55f, 0, x + w * 1.55f, 0, k, at);
        c.drawRoundRect(new RectF(x - w * 1.55f, y - h - 3, x + w * 1.55f, y - h + 5), 3, 3, p);
        c.drawRoundRect(new RectF(x - w * 1.35f, y - h * 0.52f, x + w * 1.35f, y - h * 0.52f + 6), 3, 3, p);
        gumbad(c, s, x, y - h - 21, w * 0.82f);
    }

    private void mehraab(Canvas c, int[] s, boolean lit, float x, float y, float w, float h) {
        for (int i = 0; i < 2; i++) {
            float a = i == 0 ? w + 1.6f : w, b = i == 0 ? h + 2.4f : h;
            Path t = new Path();
            t.moveTo(x - a, y);
            t.lineTo(x - a, y - b * 0.55f);
            t.cubicTo(x - a, y - b * 0.85f, x - a * 0.3f, y - b * 0.92f, x, y - b);
            t.cubicTo(x + a * 0.3f, y - b * 0.92f, x + a, y - b * 0.85f, x + a, y - b * 0.55f);
            t.lineTo(x + a, y);
            t.close();
            if (i == 0) flat((s[6] & 0xFFFFFF) | 0x8C000000);
            else if (lit) lin(0, y - h, 0, y, new int[] {0xFFFFF1C4, 0xFFFFC765, 0xFFE8923A}, new float[] {0, 0.6f, 1});
            else flat(s[8]);
            c.drawPath(t, p);
        }
    }

    private void masjid(Canvas c, int[] s, boolean lit) {
        int[] k = {s[6], s[7], s[8]};
        float[] at = {0, 0.55f, 1};
        minar(c, s, 268, 318, 120, 8);
        minar(c, s, 532, 318, 120, 8);
        lin(306, 0, 494, 0, k, at);
        fill(c, 306, 318, 306, 270, 494, 270, 494, 318);
        lin(352, 0, 448, 0, k, at);
        fill(c, 352, 270, 352, 252, 448, 252, 448, 270);
        flat(s[8]);
        fill(c, 494, 318, 494, 270, 512, 264, 512, 314);
        fill(c, 448, 270, 448, 252, 456, 248, 456, 267);
        flat(s[6]);
        fill(c, 306, 270, 322, 264, 512, 264, 494, 270);
        fill(c, 352, 252, 360, 248, 456, 248, 448, 252);
        gumbad(c, s, 329, 266, 16);
        gumbad(c, s, 471, 266, 16);
        gumbad(c, s, 400, 251, 38);
        mehraab(c, s, lit, 400, 318, 14, 38);
        for (float x : new float[] {364, 436}) mehraab(c, s, lit, x, 318, 8, 26);
        for (float x : new float[] {334, 466}) mehraab(c, s, lit, x, 318, 7, 23);
        minar(c, s, 238, 320, 84, 6);
        minar(c, s, 562, 320, 84, 6);
    }

    private void scene(Canvas c, int w, int h, int ph, float f) {
        int[] s = SKY[ph];
        float u = Math.min(w, h) / 400f;
        p.setStyle(Paint.Style.FILL);
        p.setColor(WHITE);
        p.setShader(new LinearGradient(0, 0, 0, h, new int[] {s[0], s[1], s[2], s[3]}, new float[] {0, 0.42f, 0.78f, 1}, Shader.TileMode.CLAMP));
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
            float x = w * 0.82f, y = h * 0.09f + 20 * u, r = 23 * u;
            rad(x, y, r * 4, new int[] {0x70FFD58A, 0x00FFD58A}, new float[] {0, 1});
            c.drawCircle(x, y, r * 4, p);
            rad(x - r * 0.35f, y - r * 0.4f, r * 1.7f, new int[] {0xFFFFFDF3, 0xFFF3E4BC, 0xFF8F7D55}, new float[] {0, 0.5f, 1});
            c.drawCircle(x, y, r, p);
            flat(0x40A8976A);
            c.drawCircle(x - r * 0.28f, y - r * 0.24f, r * 0.2f, p);
            c.drawCircle(x + r * 0.32f, y + r * 0.16f, r * 0.26f, p);
            c.drawCircle(x - r * 0.2f, y + r * 0.44f, r * 0.14f, p);
            p.setShader(null);
        } else if (f >= 0 && f <= 1) {
            float x = w * (0.1f + 0.8f * f), y = h * (0.66f - 0.32f * (float) Math.sin(Math.PI * f)), g = 100 * u;
            p.setColor(WHITE);
            p.setShader(new RadialGradient(x, y, g, new int[] {(s[11] & 0xFFFFFF) | 0xC8000000, (s[11] & 0xFFFFFF) | 0x46000000, s[11] & 0xFFFFFF}, new float[] {0, 0.3f, 1}, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, g, p);
            p.setShader(null);
            rad(x - 7 * u, y - 8 * u, 34 * u, new int[] {0xFFFFFFFF, 0xFFFFF0C2, 0xFFFFC04E}, new float[] {0, 0.5f, 1});
            c.drawCircle(x, y, 21 * u, p);
            p.setShader(null);
        }
        float k = w > h ? w / 780f : w / 470f, cx = 400;
        c.save();
        c.translate(w / 2f - cx * k, h - 360 * k);
        c.scale(k, k);
        lin(0, 215, 0, 330, new int[] {s[3], s[4], s[4]}, new float[] {0, 0.6f, 1});
        p.setAlpha(150);
        fill(c, 0, 296, 70, 254, 128, 276, 214, 226, 282, 268, 350, 240, 430, 272, 520, 218, 600, 262, 668, 236, 740, 268, 800, 246, 800, 362, 0, 362);
        Path a = new Path();
        a.moveTo(0, 312);
        a.cubicTo(90, 276, 170, 296, 250, 288);
        a.cubicTo(330, 280, 400, 296, 480, 288);
        a.cubicTo(560, 280, 650, 272, 800, 300);
        a.lineTo(800, 362);
        a.lineTo(0, 362);
        a.close();
        lin(0, 280, 0, 330, new int[] {s[4], s[5]}, new float[] {0, 1});
        p.setAlpha(225);
        c.drawPath(a, p);
        p.setAlpha(255);
        boolean lit = ph == NIGHT || ph == FAJR || ph == MAGHRIB;
        lin(0, 318, 0, 361, new int[] {s[9], s[10]}, new float[] {0, 1});
        c.drawRect(-1, 318, 801, 362, p);
        c.save();
        c.translate(0, 477);
        c.scale(1, -0.5f);
        c.saveLayerAlpha(new RectF(0, 60, 800, 330), 105);
        masjid(c, s, lit);
        c.restore();
        c.restore();
        lin(0, 318, 0, 361, new int[] {s[10] & 0xFFFFFF, s[10]}, new float[] {0, 1});
        c.drawRect(-1, 318, 801, 362, p);
        if (lit) {
            rad(400, 300, 170, new int[] {(s[11] & 0xFFFFFF) | 0x50000000, s[11] & 0xFFFFFF}, new float[] {0, 1});
            c.drawCircle(400, 300, 170, p);
        }
        masjid(c, s, lit);
        p.setShader(null);
        c.restore();
    }
}
