import { gcm } from '@noble/ciphers/aes.js';
import { randomBytes } from '@noble/ciphers/utils.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

/**
 * Chiffrement de la copie locale (mode hors ligne). Les fiches et les saisies en attente contiennent des données
 * personnelles : sur une tablette perdue, elles ne doivent pas se lire dans le stockage du navigateur.
 *
 * - Les données sont chiffrées (AES-256-GCM) avec une clé aléatoire (« clé de données »).
 * - Cette clé est enveloppée par une clé dérivée du mot de passe de l'utilisateur (PBKDF2) : sans le mot de passe, la
 *   copie est illisible. L'enveloppe (« trousseau ») reste dans le navigateur, la clé de données jamais en clair.
 * - La clé de données ne vit qu'en mémoire : jamais dans `localStorage` ni `sessionStorage`, que le navigateur peut
 *   écrire sur disque. Après un rechargement ou une fermeture de l'onglet, le mot de passe est redemandé.
 *
 * Bibliothèque @noble : synchrone (indispensable pour chiffrer au fil des transactions IndexedDB) et sans WebCrypto,
 * absente hors HTTPS (serveur de test en HTTP).
 */

const natif = () => globalThis.crypto?.subtle ?? null;

/**
 * Itérations PBKDF2, stockées dans le trousseau (modifiables sans casser l'existant). Avec WebCrypto (HTTPS) la
 * dérivation est native et rapide ; en HTTP (serveur de test) il faut se rabattre sur du JavaScript, 10 à 20 fois
 * plus lent : on réduit alors le nombre d'itérations pour que la connexion reste utilisable.
 */
export const iterationsParDefaut = (): number => (natif() ? 600_000 : 100_000);

export interface Cle {
  userId: string;
  dek: Uint8Array;
}

export interface Trousseau {
  sel: string;
  iter: number;
  /** Clé de données enveloppée (nonce + chiffré), en base64. */
  dek: string;
}

let courante: Cle | null = null;

const enBase64 = (o: Uint8Array) => btoa(String.fromCharCode(...o));
const deBase64 = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const cleCourante = (): Cle | null => courante;

export function poserCle(cle: Cle | null): void {
  courante = cle;
}

export function chiffrerOctets(dek: Uint8Array, octets: Uint8Array): Uint8Array {
  const nonce = randomBytes(12);
  const chiffre = gcm(dek, nonce).encrypt(octets);
  const sortie = new Uint8Array(nonce.length + chiffre.length);
  sortie.set(nonce);
  sortie.set(chiffre, nonce.length);
  return sortie;
}

/** Lève une erreur si la clé est mauvaise ou les données altérées (GCM authentifie). */
export function dechiffrerOctets(dek: Uint8Array, donnees: Uint8Array): Uint8Array {
  return gcm(dek, donnees.subarray(0, 12)).decrypt(donnees.subarray(12));
}

export const chiffrerJson = (dek: Uint8Array, v: unknown): Uint8Array =>
  chiffrerOctets(dek, new TextEncoder().encode(JSON.stringify(v)));

export const dechiffrerJson = (dek: Uint8Array, d: Uint8Array): Record<string, unknown> =>
  JSON.parse(new TextDecoder().decode(dechiffrerOctets(dek, d))) as Record<string, unknown>;

/** PBKDF2-HMAC-SHA256 : le résultat est identique avec WebCrypto et avec @noble, un trousseau s'ouvre des deux façons. */
async function deriver(motDePasse: string, sel: Uint8Array, iter: number): Promise<Uint8Array> {
  const mdp = new TextEncoder().encode(motDePasse);
  const subtle = natif();
  if (!subtle)
    return pbkdf2Async(sha256, mdp, sel, { c: iter, dkLen: 32 });
  const base = await subtle.importKey('raw', mdp as BufferSource, 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sel as BufferSource, iterations: iter },
    base,
    256,
  );
  return new Uint8Array(bits);
}

export const nouvelleCleDeDonnees = (): Uint8Array => randomBytes(32);

export async function creerTrousseau(
  motDePasse: string,
  dek: Uint8Array,
  iter: number = iterationsParDefaut(),
): Promise<Trousseau> {
  const sel = randomBytes(16);
  const kek = await deriver(motDePasse, sel, iter);
  return { sel: enBase64(sel), iter, dek: enBase64(chiffrerOctets(kek, dek)) };
}

/** La clé de données, ou null si le mot de passe n'est pas celui qui protège ce trousseau. */
export async function ouvrirTrousseau(
  t: Trousseau,
  motDePasse: string,
): Promise<Uint8Array | null> {
  try {
    const kek = await deriver(motDePasse, deBase64(t.sel), t.iter);
    return dechiffrerOctets(kek, deBase64(t.dek));
  } catch {
    return null;
  }
}
