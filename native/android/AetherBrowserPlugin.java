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

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;
import java.util.zip.InflaterInputStream;

/**
 * Embedded native Android WebView inside Vanta-Aether.
 * Opens all http/https sites DIRECTLY inside the app (never kicks out to Yandex/Chrome),
 * bypasses iframe X-Frame-Options limits, and applies tracker/ad blocking.
 */
@CapacitorPlugin(name = "AetherBrowser")
public class AetherBrowserPlugin extends Plugin {
    private static WeakReference<AetherBrowserPlugin> activeInstance = null;

    private WebView webView;
    private WebView scraperWebView;
    private String currentUrl = "";
    private boolean adBlockEnabled = true;
    private boolean isVisible = false;
    private final ExecutorService httpPool = Executors.newFixedThreadPool(6);
    private final java.util.ArrayDeque<ScrapeTask> scrapeQueue = new java.util.ArrayDeque<>();
    private boolean scrapeBusy = false;
    private final android.os.Handler mainHandler = new android.os.Handler(android.os.Looper.getMainLooper());

    private static class ScrapeTask {
        final String url;
        final String script;
        final int timeoutMs;
        final boolean desktopUa;
        final int settleMs;
        final PluginCall call;
        boolean finished = false;

        ScrapeTask(String url, String script, int timeoutMs, boolean desktopUa, int settleMs, PluginCall call) {
            this.url = url;
            this.script = script;
            this.timeoutMs = timeoutMs;
            this.desktopUa = desktopUa;
            this.settleMs = settleMs;
            this.call = call;
        }
    }

    private static final String DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
    private static final int MAX_REDIRECTS = 5;
    private static final int MAX_BODY_BYTES = 2 * 1024 * 1024;
    private static final Pattern CHARSET_PATTERN =
            Pattern.compile("charset=\\s*\"?([A-Za-z0-9._-]+)\"?", Pattern.CASE_INSENSITIVE);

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
    public void nativeFetch(PluginCall call) {
        String rawUrl = call.getString("url", "");
        JSObject customHeaders = call.getObject("headers", new JSObject());

        if (rawUrl == null || rawUrl.isEmpty()) {
            JSObject empty = new JSObject();
            empty.put("status", 0);
            empty.put("ok", false);
            empty.put("body", "");
            call.resolve(empty);
            return;
        }

        // Copy headers on caller thread before jumping to pool
        final java.util.HashMap<String, String> headerMap = new java.util.HashMap<>();
        if (customHeaders != null) {
            Iterator<String> keys = customHeaders.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                String v = customHeaders.optString(k, "");
                if (k != null && !k.isEmpty() && v != null && !v.isEmpty()) {
                    headerMap.put(k, v);
                }
            }
        }

        httpPool.execute(() -> {
            JSObject result = performHttpGet(rawUrl, headerMap);
            call.resolve(result);
        });
    }

    private JSObject performHttpGet(String startUrl, java.util.Map<String, String> headers) {
        JSObject result = new JSObject();
        result.put("status", 0);
        result.put("ok", false);
        result.put("body", "");

        String targetUrl = startUrl;
        HttpURLConnection conn = null;

        try {
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                URI uri = new URI(targetUrl);
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.US) : "";
                if (!"http".equals(scheme) && !"https".equals(scheme)) {
                    return result;
                }

                URL url = uri.toURL();
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(10000);
                conn.setUseCaches(false);
                conn.setRequestProperty("User-Agent", DESKTOP_UA);
                conn.setRequestProperty("Accept", "application/json, text/html, application/xml, text/xml;q=0.9, */*;q=0.8");
                conn.setRequestProperty("Accept-Language", "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7");
                conn.setRequestProperty("Accept-Encoding", "gzip, deflate");

                if (headers != null) {
                    for (java.util.Map.Entry<String, String> entry : headers.entrySet()) {
                        conn.setRequestProperty(entry.getKey(), entry.getValue());
                    }
                }

                int code = conn.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307
                        || code == 308) {
                    String location = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (location == null || location.isEmpty()) {
                        result.put("status", code);
                        return result;
                    }
                    targetUrl = uri.resolve(location).toString();
                    continue;
                }

                result.put("status", code);
                result.put("ok", code >= 200 && code < 300);

                InputStream rawStream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                if (rawStream != null) {
                    String encoding = conn.getContentEncoding();
                    InputStream decoded = rawStream;
                    if (encoding != null) {
                        String encLower = encoding.toLowerCase(Locale.US);
                        if (encLower.contains("gzip")) {
                            decoded = new GZIPInputStream(new BufferedInputStream(rawStream));
                        } else if (encLower.contains("deflate")) {
                            decoded = new InflaterInputStream(new BufferedInputStream(rawStream));
                        }
                    }

                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    byte[] chunk = new byte[8192];
                    int total = 0;
                    int n;
                    while ((n = decoded.read(chunk)) != -1) {
                        int allow = Math.min(n, MAX_BODY_BYTES - total);
                        if (allow > 0) {
                            buffer.write(chunk, 0, allow);
                            total += allow;
                        }
                        if (total >= MAX_BODY_BYTES) break;
                    }
                    decoded.close();

                    Charset charset = resolveCharset(conn.getContentType());
                    result.put("body", new String(buffer.toByteArray(), charset));
                }
                return result;
            }
        } catch (Exception ignored) {
            // Return safe empty result so JS can continue with other providers
        } finally {
            if (conn != null) {
                try {
                    conn.disconnect();
                } catch (Exception ignored) {
                }
            }
        }
        return result;
    }

    private Charset resolveCharset(String contentType) {
        if (contentType != null) {
            Matcher matcher = CHARSET_PATTERN.matcher(contentType);
            if (matcher.find()) {
                try {
                    return Charset.forName(matcher.group(1));
                } catch (Exception ignored) {
                }
            }
        }
        return StandardCharsets.UTF_8;
    }

    @PluginMethod
    public void scrapeDom(PluginCall call) {
        String url = call.getString("url", "");
        String script = call.getString("script", "document.documentElement ? document.documentElement.outerHTML : ''");
        int timeoutMs = Math.max(2000, Math.min(12000, call.getInt("timeoutMs", 7500)));
        int settleMs = Math.max(0, Math.min(2500, call.getInt("settleMs", 550)));
        boolean desktopUa = call.getBoolean("desktopUa", true);

        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
            JSObject empty = new JSObject();
            empty.put("ok", false);
            empty.put("value", "");
            call.resolve(empty);
            return;
        }

        mainHandler.post(() -> {
            scrapeQueue.addLast(new ScrapeTask(url, script, timeoutMs, desktopUa, settleMs, call));
            runNextScrape();
        });
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void ensureScraperWebView() {
        if (scraperWebView != null) return;
        scraperWebView = new WebView(getContext());
        WebSettings settings = scraperWebView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        // Skip downloading images/media during background search -> 3x faster & minimal data
        settings.setLoadsImagesAutomatically(false);
        settings.setBlockNetworkImage(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
            CookieManager.getInstance().setAcceptThirdPartyCookies(scraperWebView, true);
        }
    }

    private void runNextScrape() {
        if (scrapeBusy || scrapeQueue.isEmpty()) return;
        if (getContext() == null) {
            while (!scrapeQueue.isEmpty()) {
                ScrapeTask dropped = scrapeQueue.pollFirst();
                if (dropped != null && !dropped.finished) {
                    dropped.finished = true;
                    JSObject empty = new JSObject();
                    empty.put("ok", false);
                    empty.put("value", "");
                    dropped.call.resolve(empty);
                }
            }
            return;
        }

        ScrapeTask task = scrapeQueue.pollFirst();
        if (task == null) return;
        scrapeBusy = true;

        ensureScraperWebView();
        WebSettings settings = scraperWebView.getSettings();
        if (task.desktopUa) {
            settings.setUserAgentString(DESKTOP_UA);
        } else {
            String baseUa = WebSettings.getDefaultUserAgent(getContext());
            settings.setUserAgentString(baseUa != null ? baseUa.replace("; wv", "") : DESKTOP_UA);
        }

        final Runnable finishWithTimeout = () -> finishScrapeTask(task, false, "");
        mainHandler.postDelayed(finishWithTimeout, task.timeoutMs);

        scraperWebView.setWebViewClient(new WebViewClient() {
            private boolean evalScheduled = false;

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                String scheme = uri.getScheme();
                return !("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme));
            }

            @Override
            public void onPageFinished(WebView view, String loadedUrl) {
                super.onPageFinished(view, loadedUrl);
                if (task.finished || evalScheduled || "about:blank".equals(loadedUrl)) return;
                evalScheduled = true;
                mainHandler.postDelayed(() -> {
                    if (task.finished || scraperWebView == null) return;
                    scraperWebView.evaluateJavascript(task.script, rawValue -> {
                        mainHandler.removeCallbacks(finishWithTimeout);
                        String decoded = decodeJsEvalValue(rawValue);
                        finishScrapeTask(task, decoded != null && !decoded.isEmpty(), decoded != null ? decoded : "");
                    });
                }, task.settleMs);
            }
        });

        scraperWebView.loadUrl(task.url);
    }

    private void finishScrapeTask(ScrapeTask task, boolean ok, String value) {
        if (task.finished) return;
        task.finished = true;
        JSObject res = new JSObject();
        res.put("ok", ok);
        res.put("value", value != null ? value : "");
        task.call.resolve(res);

        if (scraperWebView != null) {
            scraperWebView.stopLoading();
            scraperWebView.setWebViewClient(new WebViewClient());
            scraperWebView.loadUrl("about:blank");
        }
        scrapeBusy = false;
        mainHandler.post(this::runNextScrape);
    }

    private String decodeJsEvalValue(String rawValue) {
        if (rawValue == null || "null".equals(rawValue)) return "";
        try {
            Object parsed = new org.json.JSONTokener(rawValue).nextValue();
            return parsed != null ? parsed.toString() : "";
        } catch (Exception ignored) {
            return rawValue;
        }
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
        mainHandler.removeCallbacksAndMessages(null);
        while (!scrapeQueue.isEmpty()) {
            ScrapeTask dropped = scrapeQueue.pollFirst();
            if (dropped != null && !dropped.finished) {
                dropped.finished = true;
                JSObject empty = new JSObject();
                empty.put("ok", false);
                empty.put("value", "");
                dropped.call.resolve(empty);
            }
        }
        if (scraperWebView != null) {
            scraperWebView.stopLoading();
            scraperWebView.destroy();
            scraperWebView = null;
        }
        httpPool.shutdownNow();
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.handleOnDestroy();
    }
}
