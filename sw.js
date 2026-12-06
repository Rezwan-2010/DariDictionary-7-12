const CACHE_NAME = 'dari-dictionary-v1';
const ASSETS_TO_CACHE = [
  './index.html',
  './style.css',
  './features.js',
  './vocabulary.js',
  './manifest.json',
  './logo.png',
  './logo 1.png',
  './Book.png',
  './Heart.png',
  './Exam.png',
  './Writing Exam.png',
  './FlashCard.png',
  './Game.png',
  './Speed.png',
  './AI.png',
  './Add.png',
  './Progress.png',
  './Random.png',
  './Star.png',
  './Streak.png'
];

// Install Service Worker and Cache Files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
});

// Activate and Clean Old Caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
});

// Fetch from Cache or Network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request).catch(() => {
        // Fallback or offline handling if needed
      });
    })
  );
});