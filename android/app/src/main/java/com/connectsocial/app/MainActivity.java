package com.connectsocial.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.SpannableString;
import android.text.style.ForegroundColorSpan;
import android.view.View;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 4102;
    private static final long SPLASH_MINIMUM_MS = 7000;
    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private FrameLayout rootLayout;
    private View splashView;
    private SplashTextureDrawable splashBackground;
    private TextView splashLogo;
    private boolean pageFinished = false;
    private boolean minimumSplashTimePassed = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(true);
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        getWindow().setStatusBarColor(Color.rgb(37, 99, 235));
        getWindow().setNavigationBarColor(Color.rgb(37, 99, 235));
        getWindow().getDecorView().setSystemUiVisibility(0);

        rootLayout = new FrameLayout(this);
        webView = new WebView(this);
        webView.setVisibility(View.INVISIBLE);
        rootLayout.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        splashView = createSplashView();
        rootLayout.addView(splashView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(rootLayout);

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            minimumSplashTimePassed = true;
            hideSplashIfReady();
        }, SPLASH_MINIMUM_MS);

        webView.addJavascriptInterface(new AndroidThemeBridge(), "AndroidConnect");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setLoadsImagesAutomatically(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if ("williamsjenifermary-dot.github.io".equals(host)) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // Mark the page ready immediately so a failed theme callback cannot
                // leave the native splash covering the login or signup screen.
                pageFinished = true;

                // Read the saved website theme while the splash is still visible.
                view.evaluateJavascript(
                    "(function(){var theme=localStorage.getItem('connectDark');return theme==='1'?'dark':(theme==='0'?'light':'unset');})()",
                    value -> {
                        // Only override the native splash preference when the website
                        // has an explicit saved choice. An empty or missing localStorage
                        // value must not turn a dark splash back to light.
                        if ("\"dark\"".equals(value)) {
                            updateSplashTheme(true);
                        } else if ("\"light\"".equals(value)) {
                            updateSplashTheme(false);
                        }
                        hideSplashIfReady();
                    }
                );

                // Safety fallback: always dismiss the splash shortly after the page loads,
                // even if evaluateJavascript never returns a result.
                new Handler(Looper.getMainLooper()).postDelayed(
                    MainActivity.this::hideSplashIfReady, 1200
                );
                hideSplashIfReady();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                Intent intent = params.createIntent();
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        if (savedInstanceState == null) {
            webView.loadUrl("https://williamsjenifermary-dot.github.io/connect-social/");
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    private View createSplashView() {
        FrameLayout splash = new FrameLayout(this);
        boolean darkTheme = getSharedPreferences("connect_theme", MODE_PRIVATE).getBoolean("dark", false);
        splashBackground = new SplashTextureDrawable(darkTheme, getResources().getDisplayMetrics().density);
        splash.setBackground(splashBackground);

        LinearLayout center = new LinearLayout(this);
        center.setOrientation(LinearLayout.VERTICAL);
        center.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams centerParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        splash.addView(center, centerParams);

        TextView logo = new TextView(this);
        splashLogo = logo;
        SpannableString wordmark = new SpannableString("Connect•");
        wordmark.setSpan(new ForegroundColorSpan(Color.rgb(37, 99, 235)), 1, 2, 0);
        wordmark.setSpan(new ForegroundColorSpan(Color.rgb(37, 99, 235)), 7, 8, 0);
        logo.setText(wordmark);
        logo.setTextSize(38);
        logo.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        logo.setTextColor(darkTheme ? Color.WHITE : Color.rgb(23, 37, 84));
        logo.setGravity(Gravity.CENTER);
        logo.setIncludeFontPadding(false);
        center.addView(logo, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        View accent = new View(this);
        GradientDrawable accentShape = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] { Color.rgb(147, 197, 253), Color.rgb(37, 99, 235), Color.rgb(147, 197, 253) });
        accentShape.setCornerRadius(dp(4));
        accent.setBackground(accentShape);
        LinearLayout.LayoutParams accentParams = new LinearLayout.LayoutParams(dp(92), dp(4));
        accentParams.topMargin = dp(18);
        center.addView(accent, accentParams);

        return splash;
    }

    private int dp(float value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    private void hideSplashIfReady() {
        if (pageFinished && minimumSplashTimePassed && splashView != null
                && splashView.getParent() == rootLayout) {
            webView.setVisibility(View.VISIBLE);
            rootLayout.removeView(splashView);
            splashView = null;
        }
    }

    private static class SplashTextureDrawable extends android.graphics.drawable.Drawable {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private boolean darkTheme;
        private final float density;

        SplashTextureDrawable(boolean darkTheme, float density) {
            this.darkTheme = darkTheme;
            this.density = density;
        }

        private float dp(float value) { return value * density; }
        void setDarkTheme(boolean darkTheme) { this.darkTheme = darkTheme; invalidateSelf(); }

        @Override
        public void draw(Canvas canvas) {
            android.graphics.Rect bounds = getBounds();
            int start = darkTheme ? Color.rgb(8, 12, 24) : Color.rgb(255, 255, 255);
            int end = darkTheme ? Color.rgb(17, 27, 48) : Color.rgb(239, 246, 255);
            paint.setShader(new android.graphics.LinearGradient(
                0, 0, bounds.width(), bounds.height(), start, end,
                android.graphics.Shader.TileMode.CLAMP));
            canvas.drawRect(bounds, paint);
            paint.setShader(null);

            paint.setColor(darkTheme ? Color.argb(34, 96, 165, 250) : Color.argb(22, 37, 99, 235));
            paint.setStrokeWidth(1.2f);
            float spacing = 34f;
            for (float x = -bounds.height(); x < bounds.width(); x += spacing) {
                canvas.drawLine(x, 0, x + bounds.height(), bounds.height(), paint);
            }

            paint.setColor(darkTheme ? Color.argb(38, 96, 165, 250) : Color.argb(28, 37, 99, 235));
            float dotSpacing = 22f;
            for (float x = 18; x < bounds.width(); x += dotSpacing) {
                for (float y = 18; y < bounds.height(); y += dotSpacing) {
                    canvas.drawCircle(x, y, 1.1f, paint);
                }
            }

            paint.setColor(darkTheme ? Color.argb(30, 37, 99, 235) : Color.argb(22, 37, 99, 235));
            canvas.drawCircle(bounds.width() * 0.08f, bounds.height() * 0.12f, 76f, paint);
            canvas.drawCircle(bounds.width() * 0.94f, bounds.height() * 0.88f, 112f, paint);

            // Signature Connect texture: soft flowing wave ribbons.
            paint.setShader(null);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.35f);
            paint.setColor(darkTheme ? Color.argb(58, 59, 130, 246) : Color.argb(42, 37, 99, 235));
            for (int band = 0; band < 5; band++) {
                android.graphics.Path wave = new android.graphics.Path();
                float yBase = bounds.height() * (0.17f + band * 0.018f);
                wave.moveTo(-dp(20), yBase);
                for (int step = 0; step <= 20; step++) {
                    float x = bounds.width() * step / 20f;
                    float y = yBase + (float) Math.sin((step / 20f * Math.PI * 2.0) + band * 0.42f) * dp(17);
                    wave.lineTo(x, y);
                }
                canvas.drawPath(wave, paint);
            }

            // A second, quieter wave group near the lower edge frames the wordmark.
            paint.setColor(darkTheme ? Color.argb(43, 59, 130, 246) : Color.argb(34, 37, 99, 235));
            for (int band = 0; band < 4; band++) {
                android.graphics.Path wave = new android.graphics.Path();
                float yBase = bounds.height() * (0.79f + band * 0.018f);
                wave.moveTo(-dp(20), yBase);
                for (int step = 0; step <= 20; step++) {
                    float x = bounds.width() * step / 20f;
                    float y = yBase + (float) Math.sin((step / 20f * Math.PI * 2.0) + band * 0.5f) * dp(13);
                    wave.lineTo(x, y);
                }
                canvas.drawPath(wave, paint);
            }

            // Fine geometric diamond outlines and subtle contour details.
            paint.setColor(darkTheme ? Color.argb(48, 96, 165, 250) : Color.argb(35, 37, 99, 235));
            paint.setStrokeWidth(1f);
            float unit = dp(18);
            for (int i = 0; i < 4; i++) {
                float cx = bounds.width() * (i % 2 == 0 ? 0.13f : 0.87f);
                float cy = bounds.height() * (i < 2 ? 0.25f : 0.72f);
                float radius = unit * (1.0f + (i % 2) * 0.35f);
                android.graphics.Path diamond = new android.graphics.Path();
                diamond.moveTo(cx, cy - radius);
                diamond.lineTo(cx + radius, cy);
                diamond.lineTo(cx, cy + radius);
                diamond.lineTo(cx - radius, cy);
                diamond.close();
                canvas.drawPath(diamond, paint);
                canvas.drawCircle(cx, cy, radius * 1.65f, paint);
            }
            paint.setStyle(Paint.Style.FILL);
        }

        @Override
        public void setAlpha(int alpha) { }

        @Override
        public void setColorFilter(android.graphics.ColorFilter colorFilter) { }

        @Override
        public int getOpacity() { return android.graphics.PixelFormat.OPAQUE; }
    }

    @Override
    protected void onResume() {
        super.onResume();
        showSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) showSystemBars();
    }

    private void showSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(true);
            if (getWindow().getInsetsController() != null) {
                getWindow().getInsetsController().show(
                    android.view.WindowInsets.Type.statusBars()
                    | android.view.WindowInsets.Type.navigationBars()
                );
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(0);
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
    }

    private void updateSplashTheme(boolean darkTheme) {
        getSharedPreferences("connect_theme", MODE_PRIVATE).edit().putBoolean("dark", darkTheme).apply();
        if (splashBackground != null) splashBackground.setDarkTheme(darkTheme);
        if (splashLogo != null) splashLogo.setTextColor(darkTheme ? Color.WHITE : Color.rgb(23, 37, 84));
    }

    private class AndroidThemeBridge {
        @JavascriptInterface
        public String getSavedTheme() {
            android.content.SharedPreferences prefs = getSharedPreferences("connect_theme", MODE_PRIVATE);
            if (!prefs.contains("dark")) return null;
            return prefs.getBoolean("dark", false) ? "dark" : "light";
        }

        @JavascriptInterface
        public void setSplashTheme(final boolean darkTheme) {
            runOnUiThread(() -> updateSplashTheme(darkTheme));
        }

        @JavascriptInterface
        public void setNavigationBarTheme(final String color, final boolean lightIcons) {
            if (color == null || !color.matches("#[0-9a-fA-F]{6}")) return;
            runOnUiThread(() -> {
                int parsed = Color.parseColor(color);
                getWindow().setNavigationBarColor(parsed);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    getWindow().setNavigationBarDividerColor(parsed);
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    getWindow().setNavigationBarContrastEnforced(false);
                }
                int flags = getWindow().getDecorView().getSystemUiVisibility();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (lightIcons) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    else flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    getWindow().getDecorView().setSystemUiVisibility(flags);
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
