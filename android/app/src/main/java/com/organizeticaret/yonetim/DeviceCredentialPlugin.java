package com.organizeticaret.yonetim;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Parmak izi donanımı olmayan cihazlar (ör. birçok tablet) için yedek: Android'in kendi
 * ekran kilidi (PIN / desen / parola) doğrulama penceresini açar.
 */
@CapacitorPlugin(name = "DeviceCredential")
public class DeviceCredentialPlugin extends Plugin {

  private KeyguardManager keyguard() {
    return (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
  }

  @PluginMethod
  public void isSecure(PluginCall call) {
    KeyguardManager km = keyguard();
    JSObject ret = new JSObject();
    ret.put("secure", km != null && km.isDeviceSecure());
    call.resolve(ret);
  }

  @PluginMethod
  @SuppressWarnings("deprecation")
  public void confirm(PluginCall call) {
    KeyguardManager km = keyguard();
    if (km == null || !km.isDeviceSecure()) {
      call.reject("Cihazda ekran kilidi (PIN, desen veya parola) tanımlı değil.", "notSecure");
      return;
    }
    Intent intent = km.createConfirmDeviceCredentialIntent(
      call.getString("title", "WillToYou Yönetim"),
      call.getString("description", "")
    );
    if (intent == null) {
      call.reject("Ekran kilidi penceresi açılamadı.", "unavailable");
      return;
    }
    startActivityForResult(call, intent, "confirmResult");
  }

  @ActivityCallback
  private void confirmResult(PluginCall call, ActivityResult result) {
    if (call == null) return;
    if (result.getResultCode() == Activity.RESULT_OK) {
      call.resolve();
    } else {
      call.reject("Doğrulama iptal edildi.", "cancelled");
    }
  }
}
