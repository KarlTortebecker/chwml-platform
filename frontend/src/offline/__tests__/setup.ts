// IndexedDB en mémoire pour Dexie, et un `localStorage` minimal (l'environnement de test est Node).
import 'fake-indexeddb/auto';

const magasin = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => magasin.get(k) ?? null,
    setItem: (k: string, v: string) => void magasin.set(k, v),
    removeItem: (k: string) => void magasin.delete(k),
    clear: () => magasin.clear(),
  },
});

// Les tests existants manipulent la copie locale sans se connecter : on leur donne une clé de test.
import { poserCle } from '../chiffrement';
poserCle({ userId: 'test', dek: new Uint8Array(32).fill(7) });
