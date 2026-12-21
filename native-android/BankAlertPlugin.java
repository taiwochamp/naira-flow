package com.nairaflow.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name = "BankAlert")
public class BankAlertPlugin extends Plugin {
  private static final String PREFS_NAME = "nairaflow_native_alerts";
  private static final String KEY_ALERTS = "alerts";

  @PluginMethod
  public void isEnabled(PluginCall call) {
    Context ctx = getContext();
    String flat = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
    boolean enabled = false;
    if (flat != null) {
      ComponentName cn = new ComponentName(ctx, BankAlertListenerService.class);
      enabled = flat.contains(cn.flattenToString()) || flat.contains(ctx.getPackageName());
    }
    JSObject ret = new JSObject();
    ret.put("enabled", enabled);
    call.resolve(ret);
  }

  @PluginMethod
  public void openSettings(PluginCall call) {
    Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    getContext().startActivity(intent);
    call.resolve();
  }

  @PluginMethod
  public void getAlerts(PluginCall call) {
    try {
      SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
      JSONArray arr = new JSONArray(prefs.getString(KEY_ALERTS, "[]"));
      JSObject ret = new JSObject();
      ret.put("alerts", new JSArray(arr.toString()));
      call.resolve(ret);
    } catch (Exception e) {
      JSObject ret = new JSObject();
      ret.put("alerts", new JSArray());
      call.resolve(ret);
    }
  }

  @PluginMethod
  public void clearAlerts(PluginCall call) {
    SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    prefs.edit().putString(KEY_ALERTS, "[]").apply();
    call.resolve();
  }
}
