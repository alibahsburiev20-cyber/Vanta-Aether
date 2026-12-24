package ai.vantaaether.browser;

import android.annotation.SuppressLint;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Embedded native Android WebView inside Vanta-Aether.
 * Opens all http/https sites DIRECTLY inside the app (never kicks out to Yandex/Chrome),
 * bypasses iframe X-Frame-Options limits, and applies tracker/ad blocking.
 */
@CapacitorPlugin(name = "AetherBrowser")
public class AetherBrowserPlugin extends Plugin {
    private static WeakReference<AetherBrowserPlugin> activeInstance = null;

    private WebView webView;
    private String currentUrl = "";
    private boolean adBlockEnabled = true;
    private boolean isVisible = false;

    private static final Set<String> TRACKER_HOSTS = new HashSet<>(Arrays.asList(
            "google-analytics.com",
            "googletagmanager.com",
            "doubleclick.net",
            "googlesyndication.com",
            "googleadservices.com",
            "mc.yandex.ru",
            "metrika.yandex.ru",
            "an.yandex.ru",
            "ads.yandex.ru",
            "adfox.ru",
            "yandexadexchange.net",
            "top-fwz1.mail.ru",
            "target.my.com",
            "criteo.com",
            "criteo.net",
            "taboola.com",
            "outbrain.com",
            "hotjar.com",
            "mixpanel.com",
            "amplitude.com",
            "segment.io",
            "clarity.ms",
            "connect.facebook.net",
            "pixel.facebook.com",
            "analytics.tiktok.com",
            "fpjs.io",
            "fingerprintjs.com",
            "popads.net",
            "propellerads.com",
            "mgid.com"
    ));

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    public static boolean handleHardwareBack() {
        if (activeInstance == null) return false;
        AetherBrowserPlugin plugin = activeInstance.get();
        if (plugin == null || plugin.webView == null || !plugin.isVisible) return false;
        if (plugin.webView.canGoBack()) {
            plugin.webView.goBack();
            return true;
        }
        return false;
    }

    private boolean isTrackerHost(String host) {
        if (host == null || host.isEmpty()) return false;
        String lower = host.toLowerCase();
        for (String tracker : TRACKER_HOSTS) {
            if (lower.equals(tracker) || lower.endsWith("." + tracker)) {
                return true;
            }
        }
        return false;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void ensureWebView() {
        if (webView != null) return;

        webView = new WebView(getContext());
        webView.setBackgroundColor(Color.parseColor("#1c1c20"));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);
        }

        // Clean mobile user agent without WebView marker issues
        String ua = settings.getUserAgentString();
        if (ua != null) {
            settings.setUserAgentString(ua.replace("; wv", ""));
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme();
                // Keep ALL http/https links strictly INSIDE Vanta-Aether!
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                    return false;
                }
                // Block non-web external intent hijacking silently
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (adBlockEnabled && request != null && !request.isForMainFrame()) {
                    Uri uri = request.getUrl();
                    if (uri != null && isTrackerHost(uri.getHost())) {
                        JSObject event = new JSObject();
                        event.put("domain", uri.getHost());
                        event.put("url", uri.toString());
                        if (getActivity() != null) {
                            getActivity().runOnUiThread(() -> notifyListeners("blocked", event));
                        }
                        return new WebResourceResponse(
                                "text/plain",
                                "utf-8",
                                new ByteArrayInputStream(new byte[0])
                        );
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                currentUrl = url != null ? url : "";
                JSObject loading = new JSObject();
                loading.put("isLoading", true);
                loading.put("progress", 15);
                notifyListeners("loading", loading);

                emitNavState(view, currentUrl);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                currentUrl = url != null ? url : currentUrl;
                JSObject loading = new JSObject();
                loading.put("isLoading", false);
                loading.put("progress", 100);
                notifyListeners("loading", loading);

                emitNavState(view, currentUrl);
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                super.doUpdateVisitedHistory(view, url, isReload);
                if (url != null && !url.isEmpty()) {
                    currentUrl = url;
                    emitNavState(view, currentUrl);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                super.onProgressChanged(view, newProgress);
                JSObject loading = new JSObject();
                loading.put("isLoading", newProgress < 100);
                loading.put("progress", newProgress);
                notifyListeners("loading", loading);
            }

            @Override
            public void onReceivedTitle(WebView view, String title) {
                super.onReceivedTitle(view, title);
                emitNavState(view, view.getUrl() != null ? view.getUrl() : currentUrl);
            }
        });

        ViewGroup root = getActivity().findViewById(android.R.id.content);
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        );
        params.gravity = Gravity.TOP | Gravity.START;
        root.addView(webView, params);
        webView.setVisibility(View.GONE);
    }

    private void emitNavState(WebView view, String url) {
        JSObject payload = new JSObject();
        payload.put("url", url != null ? url : "");
        payload.put("title", view.getTitle() != null ? view.getTitle() : "");
        payload.put("canGoBack", view.canGoBack());
        payload.put("canGoForward", view.canGoForward());
        notifyListeners("urlChange", payload);
    }

    private void applyBounds(double x, double y, double width, double height) {
        if (webView == null) return;
        float density = getContext().getResources().getDisplayMetrics().density;
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) webView.getLayoutParams();
        params.gravity = Gravity.TOP | Gravity.START;
        params.leftMargin = Math.max(0, (int) Math.round(x * density));
        params.topMargin = Math.max(0, (int) Math.round(y * density));
        params.width = Math.max(1, (int) Math.round(width * density));
        params.height = Math.max(1, (int) Math.round(height * density));
        webView.setLayoutParams(params);
    }

    @PluginMethod
    public void show(PluginCall call) {
        String url = call.getString("url", "");
        double x = call.getDouble("x", 0.0);
        double y = call.getDouble("y", 56.0);
        double width = call.getDouble("width", 360.0);
        double height = call.getDouble("height", 640.0);
        adBlockEnabled = call.getBoolean("adBlockEnabled", true);
        boolean forceReload = call.getBoolean("forceReload", false);

        getActivity().runOnUiThread(() -> {
            ensureWebView();
            applyBounds(x, y, width, height);
            webView.setVisibility(View.VISIBLE);
            webView.bringToFront();
            isVisible = true;

            if (url != null && !url.isEmpty() && (forceReload || !url.equals(currentUrl))) {
                currentUrl = url;
                webView.loadUrl(url);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setBounds(PluginCall call) {
        double x = call.getDouble("x", 0.0);
        double y = call.getDouble("y", 56.0);
        double width = call.getDouble("width", 360.0);
        double height = call.getDouble("height", 640.0);
        getActivity().runOnUiThread(() -> {
            applyBounds(x, y, width, height);
            call.resolve();
        });
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (webView != null) {
                webView.setVisibility(View.GONE);
            }
            isVisible = false;
            call.resolve();
        });
    }

    @PluginMethod
    public void goBack(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            boolean went = false;
            if (webView != null && webView.canGoBack()) {
                webView.goBack();
                went = true;
            }
            JSObject res = new JSObject();
            res.put("handled", went);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void goForward(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            boolean went = false;
            if (webView != null && webView.canGoForward()) {
                webView.goForward();
                went = true;
            }
            JSObject res = new JSObject();
            res.put("handled", went);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void reload(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (webView != null) {
                webView.reload();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void clearData(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (webView != null) {
                webView.clearCache(true);
                webView.clearHistory();
                webView.clearFormData();
                webView.loadUrl("about:blank");
                currentUrl = "";
            }
            CookieManager.getInstance().removeAllCookies(null);
            CookieManager.getInstance().flush();
            WebStorage.getInstance().deleteAllData();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.handleOnDestroy();
    }
}
