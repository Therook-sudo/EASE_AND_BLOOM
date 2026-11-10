// Ease & Bloom service worker.
// Lets phones install the app to the home screen. It doesn't cache pages,
// so members always get the latest version after a deploy.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {
  // Network as normal
});
