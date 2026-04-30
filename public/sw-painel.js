// Service Worker para Painel Gerencial Mobile PWA
// IMPORTANTE: Não fazer cache da página principal para preservar parâmetros de URL (slug)
const CACHE_NAME = 'painel-gerencial-v2';

// Apenas recursos estáticos - NÃO cachear páginas HTML com parâmetros
const urlsToCache = [];

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  // Ativar imediatamente sem cache inicial
  self.skipWaiting();
});

// Ativação - limpar caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Removendo cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Tomar controle imediatamente
  self.clients.claim();
});

// Estratégia: Network Only para preservar parâmetros de URL
// O service worker existe apenas para habilitar a instalação do PWA
self.addEventListener('fetch', (event) => {
  // Sempre buscar da rede - não fazer cache de páginas HTML
  // Isso garante que o slug seja preservado na URL
  return;
});
