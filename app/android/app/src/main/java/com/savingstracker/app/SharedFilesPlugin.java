package com.savingstracker.app;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;

/**
 * Receives the files other apps share with Holgura (Android's share menu), so a bank statement can be
 * imported without saving it first. The web code asks for them with take(); nothing leaves the phone.
 */
@CapacitorPlugin(name = "SharedFiles")
public class SharedFilesPlugin extends Plugin {

    private static final long MAX_BYTES = 20L * 1024 * 1024;

    private final List<Uri> pending = new ArrayList<>();

    @Override
    public void load() {
        collect(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (collect(intent)) {
            notifyListeners("shared", new JSObject());
        }
    }

    @PluginMethod
    public void hasShared(PluginCall call) {
        JSObject result = new JSObject();
        synchronized (pending) {
            result.put("value", !pending.isEmpty());
        }
        call.resolve(result);
    }

    @PluginMethod
    public void take(PluginCall call) {
        List<Uri> uris;
        synchronized (pending) {
            uris = new ArrayList<>(pending);
            pending.clear();
        }
        JSArray files = new JSArray();
        for (Uri uri : uris) {
            try {
                JSObject file = new JSObject();
                file.put("name", displayName(uri));
                file.put("base64", Base64.encodeToString(readAll(uri), Base64.NO_WRAP));
                files.put(file);
            } catch (Exception error) {
                call.reject("Could not read the shared file", error);
                return;
            }
        }
        JSObject result = new JSObject();
        result.put("files", files);
        call.resolve(result);
    }

    /** Remembers the files of a share intent. Returns true when there were any. */
    @SuppressWarnings("deprecation")
    private boolean collect(Intent intent) {
        if (intent == null) {
            return false;
        }
        List<Uri> found = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            Uri uri = Build.VERSION.SDK_INT >= 33
                ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
                : (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) {
                found.add(uri);
            }
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> uris = Build.VERSION.SDK_INT >= 33
                ? intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri.class)
                : intent.<Uri>getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (uris != null) {
                found.addAll(uris);
            }
        }
        if (found.isEmpty()) {
            return false;
        }
        synchronized (pending) {
            pending.addAll(found);
        }
        // So the same share is not handled again when the activity is re-created.
        getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        return true;
    }

    private String displayName(Uri uri) {
        try (Cursor cursor = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) {
                return cursor.getString(0);
            }
        } catch (RuntimeException ignored) {
            // Falls back to the last part of the uri.
        }
        String last = uri.getLastPathSegment();
        return last == null ? "extracto.xlsx" : last;
    }

    private byte[] readAll(Uri uri) throws Exception {
        try (InputStream input = getContext().getContentResolver().openInputStream(uri)) {
            if (input == null) {
                throw new JSONException("No stream for " + uri);
            }
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
                if (output.size() > MAX_BYTES) {
                    throw new JSONException("The shared file is too big");
                }
            }
            return output.toByteArray();
        }
    }
}
