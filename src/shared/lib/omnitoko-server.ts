import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import "server-only";

/**
 * Klien OmniToko untuk sisi server. API key hanya dibaca dari environment
 * (OMNITOKO_API_KEY, tanpa prefix NEXT_PUBLIC_) sehingga tidak pernah masuk
 * ke bundle browser, database, maupun repo.
 */
const BASE_URL = process.env.OMNITOKO_BASE_URL ?? "https://app.omnitoko.com/api/v1";

// Key yang diisi dari panel admin disimpan di file ini (izin 600, di luar folder
// deploy sehingga tidak tertimpa). Bila tidak ada, dipakai env OMNITOKO_API_KEY.
const KEY_FILE = process.env.OMNITOKO_KEY_FILE ?? path.join(os.homedir(), ".pisaupedia", "omnitoko.key");

export type KeySource = "file" | "env";

function readKey(): { key: string; source: KeySource } | null {
  try {
    const fromFile = fs.readFileSync(KEY_FILE, "utf8").trim();
    if (fromFile) return { key: fromFile, source: "file" };
  } catch {
    // file belum ada
  }
  const fromEnv = process.env.OMNITOKO_API_KEY?.trim();
  return fromEnv ? { key: fromEnv, source: "env" } : null;
}

export function isOmnitokoConfigured(): boolean {
  return readKey() !== null;
}

/** Info aman untuk ditampilkan: sumber dan 4 karakter terakhir, tidak pernah key utuh. */
export function omnitokoKeyInfo(): { source: KeySource; hint: string } | null {
  const k = readKey();
  return k ? { source: k.source, hint: k.key.slice(-4) } : null;
}

export function saveOmnitokoKey(key: string): void {
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(KEY_FILE, key, { mode: 0o600 });
  fs.chmodSync(KEY_FILE, 0o600);
}

export function deleteOmnitokoKey(): void {
  fs.rmSync(KEY_FILE, { force: true });
}

export class OmnitokoError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function omnitokoFetch<T>(urlPath: string, init: RequestInit = {}, keyOverride?: string): Promise<T> {
  const key = keyOverride ?? readKey()?.key;
  if (!key) throw new OmnitokoError(503, "API key OmniToko belum diatur");

  const res = await fetch(`${BASE_URL}${urlPath}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Beberapa endpoint OmniToko menolak request tanpa User-Agent browser.
      "User-Agent": "Mozilla/5.0 (compatible; PisaupediaAdmin/1.0)",
      ...init.headers,
    },
  });
  const json = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok) {
    throw new OmnitokoError(res.status, json?.error ?? json?.message ?? `OmniToko ${res.status}`);
  }
  return json as T;
}
