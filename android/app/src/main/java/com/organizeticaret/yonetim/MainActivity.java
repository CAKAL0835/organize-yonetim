package com.organizeticaret.yonetim;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  private static final int BG = Color.parseColor("#0a0c12");

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(DeviceCredentialPlugin.class);
    super.onCreate(savedInstanceState);

    // Pencere arka planı koyu: klavye açılıp kapanırken web görünümünün dışında kalan alan beyaz görünmesin.
    getWindow().setBackgroundDrawable(new ColorDrawable(BG));

    if (getBridge() != null && getBridge().getWebView() != null) {
      View web = getBridge().getWebView();
      web.setBackgroundColor(BG);

      // Android 15+ (kenardan kenara zorunlu): sistem klavye açılınca pencereyi küçültmez,
      // bu yüzden alt boşluğa klavye yüksekliğini biz ekleriz.
      // Android 14 ve öncesi: sistem pencereyi zaten küçültür (adjustResize); klavye yüksekliğini
      // bir de biz eklersek klavyenin üstünde klavye boyunda boş bir alan açılır.
      final boolean addIme = Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM;
      ViewCompat.setOnApplyWindowInsetsListener(web, (v, windowInsets) -> {
        Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
        int bottom = bars.bottom;
        if (addIme) bottom = Math.max(bottom, windowInsets.getInsets(WindowInsetsCompat.Type.ime()).bottom);
        ViewGroup.MarginLayoutParams mlp = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
        mlp.leftMargin = bars.left;
        mlp.topMargin = bars.top;
        mlp.rightMargin = bars.right;
        mlp.bottomMargin = bottom;
        v.setLayoutParams(mlp);
        return WindowInsetsCompat.CONSUMED;
      });
      ViewCompat.requestApplyInsets(web);
    }
  }
}
