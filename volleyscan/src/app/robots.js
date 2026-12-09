export default function robots() {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
        },
        sitemap: 'https://volley-scan-next.vercel.app/sitemap.xml',
    };
}