package com.aswad.timertracker;

import android.content.Context;
import android.util.AtomicFile;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Chhoti files, jo aadhi likhi hui kabhi nahi rehtin. */
final class Store {
    static final String STATE = "state.json", AGENDA = "agenda.json";

    private Store() {}

    static synchronized String read(Context c, String name) {
        AtomicFile f = new AtomicFile(new File(c.getFilesDir(), name));
        try (InputStream in = f.openRead()) {
            return new String(bytes(in, 32 << 20), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    static synchronized void write(Context c, String name, String text) throws IOException {
        AtomicFile f = new AtomicFile(new File(c.getFilesDir(), name));
        FileOutputStream out = f.startWrite();
        try {
            out.write(text.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
        } catch (IOException e) {
            f.failWrite(out);
            throw e;
        }
    }

    static byte[] bytes(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        while ((n = in.read(b)) > 0) {
            o.write(b, 0, n);
            if (o.size() > max) throw new IOException("bahot badi file");
        }
        return o.toByteArray();
    }
}
