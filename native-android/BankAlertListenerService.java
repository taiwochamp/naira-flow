package com.nairaflow.app;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class BankAlertListenerService extends NotificationListenerService {
  private static final String PREFS_NAME = "nairaflow_native_alerts";
  private static final String KEY_ALERTS = "alerts";
  private static final Set<String> WATCHED_PACKAGES = new HashSet<>(Arrays.asList(
    "com.google.android.gm",                // Gmail
    "team.opay.pay",                        // OPay
    "com.opay.agent",
    "com.wemabank.alat.prod",               // ALAT by Wema
    "com.accessbank.nextgen",               // AccessMore
    "com.moniepoint.personal",              // Moniepoint
    "com.moniepoint.business",
    "com.kuda.app",                         // Kuda
    "com.transsnet.palmpay",                // PalmPay
    "com.gtbank.gtworldv1",                 // GTWorld
    "com.zenithBank.eazymoney",             // Zenith
    "com.uba.vericash",                     // UBA
    "com.firstbank.firstmobile",            // FirstBank
    "com.google.android.apps.messaging",    // Google Messages (SMS)
    "com.android.mms",                      // Default SMS
    "com.samsung.android.messaging"         // Samsung Messages
  ));

  @Override
  public void onNotificationPosted(StatusBarNotification sbn) {
    if (sbn == null) return;
    String pkg = sbn.getPackageName();
    if (pkg == null) return;
    boolean watched = WATCHED_PACKAGES.contains(pkg)
      || pkg.contains("opay") || pkg.contains("alat") || pkg.contains("accessbank")
      || pkg.contains("moniepoint") || pkg.contains("kuda") || pkg.contains("palmpay");
    if (!watched) return;

    Notification notif = sbn.getNotification();
    if (notif == null) return;
    if ((notif.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
    if ((notif.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

    Bundle extras = notif.extras;
    if (extras == null) return;
    CharSequence tCs = extras.getCharSequence(Notification.EXTRA_TITLE);
    CharSequence bCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
    CharSequence sCs = extras.getCharSequence(Notification.EXTRA_TEXT);

    String title = tCs != null ? tCs.toString().trim() : "";
    String text = bCs != null && bCs.length() > 0
      ? bCs.toString().trim()
      : (sCs != null ? sCs.toString().trim() : "");
    String combined = (title + " " + text).trim();
    if (combined.length() < 6) return;

    // Require at least a currency/number hint or bank keyword before storing
    String lower = combined.toLowerCase();
    boolean looksFinancial = lower.contains("ngn") || lower.contains("₦")
      || lower.contains("debit") || lower.contains("credit")
      || lower.contains("transfer") || lower.contains("alert")
      || lower.contains("paid") || lower.contains("received") || lower.contains("sent");
    if (!looksFinancial) return;

    try {
      SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
      JSONArray arr = new JSONArray(prefs.getString(KEY_ALERTS, "[]"));
      long now = System.currentTimeMillis();
      String sig = (pkg + "|" + title + "|" + text).toLowerCase();

      // Deduplicate identical notifications within 5 minutes
      for (int i = 0; i < Math.min(arr.length(), 20); i++) {
        JSONObject prev = arr.optJSONObject(i);
        if (prev != null && sig.equals(prev.optString("sig")) && (now - prev.optLong("ts", 0)) < 300000) {
          return;
        }
      }

      JSONObject item = new JSONObject();
      item.put("id", "nat_" + now + "_" + Math.abs(sig.hashCode()));
      item.put("pkg", pkg);
      item.put("title", title);
      item.put("text", text);
      item.put("ts", now);
      item.put("sig", sig);

      JSONArray next = new JSONArray();
      next.put(item);
      for (int i = 0; i < Math.min(arr.length(), 49); i++) {
        next.put(arr.get(i));
      }
      prefs.edit().putString(KEY_ALERTS, next.toString()).apply();
    } catch (Exception ignored) {}
  }
}
