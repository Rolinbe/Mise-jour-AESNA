const CACHE_NAME = 'aesna-v1';

const CORE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.webmanifest',
    '/css/styles.css',
    '/css/index-inline.css',
    '/css/form-layout.css',
    '/css/footer.css',
    '/css/responsive.css',
    '/js/script.js',
    '/assets/logo.png',
    '/assets/icon-192.png',
    '/assets/icon-512.png',
    '/assets/vanille.jpg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                return response;
            })
            .catch(() => caches.match(event.request))
    );
});
