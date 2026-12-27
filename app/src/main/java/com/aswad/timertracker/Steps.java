package com.aswad.timertracker;

/** Accelerometer se qadam pehchaanta hai: har qadam mein ek uchhaal, phir theheraao. */
final class Steps {
    private float g = 9.8f;
    private boolean armed = true;
    private long last;

    boolean add(float x, float y, float z, long ms) {
        float a = (float) Math.sqrt(x * x + y * y + z * z), d = a - g;
        g += 0.1f * d;
        if (d < 0.3f) armed = true;
        if (d > 1.3f && armed && ms - last > 320) {
            armed = false;
            last = ms;
            return true;
        }
        return false;
    }
}
