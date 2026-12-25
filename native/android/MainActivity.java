package ai.vantaaether.browser;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AetherBrowserPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onBackPressed() {
        if (AetherBrowserPlugin.handleHardwareBack()) {
            return;
        }
        super.onBackPressed();
    }
}
