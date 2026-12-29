package com.aswad.timertracker;

/** Poori ginti ek hi lagataar awaaz hai: number, khaamoshi, number. Is liye waqt khisakta nahi aor Bluetooth sota nahi. */
final class Timeline {
    final short[][] clips;
    final int rate, gap;
    final long[] start;
    final long total;
    /** Ginti se pehle ki yaad dihaani, ya null. */
    final short[] intro;
    final long introAt;

    Timeline(short[][] clips, int rate, int gapSec, long lead) { this(clips, rate, gapSec, lead, null, 0); }

    Timeline(short[][] clips, int rate, int gapSec, long lead, short[] intro, long introAt) {
        this.intro = intro;
        this.introAt = introAt;
        this.clips = clips;
        this.rate = rate;
        gap = gapSec * rate;
        start = new long[clips.length];
        long p = lead;
        for (int i = 0; i < clips.length; i++) { start[i] = p; p += clips[i].length + gap; }
        total = p;
    }

    /** Is jagah kaunsa number chal raha hai; pehle number se pehle 0. */
    int numberAt(long pos) {
        int n = 0;
        while (n < start.length && start[n] <= pos) n++;
        return n;
    }

    void fill(long pos, short[] out, int len) {
        int k = Math.max(0, numberAt(pos) - 1);
        for (int i = 0; i < len; i++, pos++) {
            while (k + 1 < start.length && pos >= start[k + 1]) k++;
            long q = pos - start[k];
            long z = pos - introAt;
            out[i] = q >= 0 && q < clips[k].length ? clips[k][(int) q] : intro != null && z >= 0 && z < intro.length ? intro[(int) z] : 0;
        }
    }

    /** Rukne ke baad: number beech mein kata ho to wahi number dobara, warna wahin se aage. */
    long resumeAt(long pos) {
        int n = numberAt(pos);
        if (n == 0 && intro != null && pos > introAt && pos < introAt + intro.length) return introAt;
        return n > 0 && pos < start[n - 1] + clips[n - 1].length ? start[n - 1] : pos;
    }

    long repeatAt(long pos) { return start[Math.max(0, numberAt(pos) - 1)]; }
}
