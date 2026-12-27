package com.aswad.timertracker;

/** Poori ginti ek hi lagataar awaaz hai: number, khaamoshi, number. Is liye waqt khisakta nahi aor Bluetooth sota nahi. */
final class Timeline {
    final short[][] clips;
    final int rate, gap;
    final long[] start;
    final long total;

    Timeline(short[][] clips, int rate, int gapSec, long lead) {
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
            out[i] = q >= 0 && q < clips[k].length ? clips[k][(int) q] : 0;
        }
    }

    /** Rukne ke baad: number beech mein kata ho to wahi number dobara, warna wahin se aage. */
    long resumeAt(long pos) {
        int n = numberAt(pos);
        return n > 0 && pos < start[n - 1] + clips[n - 1].length ? start[n - 1] : pos;
    }

    long repeatAt(long pos) { return start[Math.max(0, numberAt(pos) - 1)]; }
}
