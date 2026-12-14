const express = require('express');
const path = require('path');

const app = express();
app.disable('x-powered-by');

const port = process.env.PORT || 3000;

// Security headers for all responses
app.use((req, res, next) => {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://pagead2.googlesyndication.com https://adservice.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com",
            "img-src 'self' data: blob: https:",
            "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net",
            "frame-src 'self' https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://*.google.com",
            "object-src 'none'",
            "base-uri 'self'"
        ].join('; ')
    );
    next();
});

// Clean route for the resize guide page
app.get('/guide', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.sendFile(path.join(__dirname, 'public', 'guide.html'));
});

app.get('/guide.html', (req, res) => {
    res.redirect(301, '/guide');
});

// Serve static frontend files with appropriate cache headers
app.use(
    express.static(path.join(__dirname, 'public'), {
        setHeaders: (res, filePath) => {
            if (/\.(html|css|js)$/i.test(filePath)) {
                res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
            } else if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(filePath)) {
                res.setHeader('Cache-Control', 'public, max-age=31536000');
            }
        }
    })
);

// Custom 404 handler
app.use((req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
});
