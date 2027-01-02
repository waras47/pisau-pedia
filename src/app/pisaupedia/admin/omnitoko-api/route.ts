import { NextResponse } from "next/server";

import { env } from "@/shared/config/env";
import {
  deleteOmnitokoKey,
  isOmnitokoConfigured,
  OmnitokoError,
  omnitokoFetch,
  omnitokoKeyInfo,
  saveOmnitokoKey,
} from "@/shared/lib/omnitoko-server";

export const dynamic = "force-dynamic";

interface InventoryRow {
  id: number;
  product: string;
  variant: string;
  sku: string;
  price: number;
  on_hand: number;
  reserved: number;
  available: number;
}

// Hanya admin website yang boleh memakai proxy ini: token pengguna diteruskan
// ke backend dan role-nya diperiksa di sana.
async function requireAdmin(req: Request): Promise<NextResponse | null> {
  const auth = req.headers.get("authorization");
  if (!auth) return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  const res = await fetch(`${env.apiBaseUrl}/users/me`, { headers: { Authorization: auth }, cache: "no-store" });
  if (!res.ok) return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  const json = (await res.json().catch(() => null)) as { data?: { role?: string } } | null;
  if (json?.data?.role !== "admin") return NextResponse.json({ error: "Khusus admin" }, { status: 403 });
  return null;
}

function fail(e: unknown) {
  if (e instanceof OmnitokoError) return NextResponse.json({ error: e.message }, { status: e.status });
  return NextResponse.json({ error: "Gagal menghubungi OmniToko" }, { status: 502 });
}

export async function GET(req: Request) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const action = new URL(req.url).searchParams.get("action");

  if (action === "status") {
    if (!isOmnitokoConfigured()) return NextResponse.json({ configured: false });
    try {
      const ping = await omnitokoFetch<{ org_name: string; scopes: string[] }>("/ping");
      return NextResponse.json({
        configured: true,
        ok: true,
        org_name: ping.org_name,
        scopes: ping.scopes,
        key: omnitokoKeyInfo(),
      });
    } catch (e) {
      const msg = e instanceof OmnitokoError ? e.message : "Gagal menghubungi OmniToko";
      return NextResponse.json({ configured: true, ok: false, error: msg, key: omnitokoKeyInfo() });
    }
  }

  if (action === "inventory") {
    try {
      const items: InventoryRow[] = [];
      for (let page = 1; page <= 20; page++) {
        const r = await omnitokoFetch<{ data: InventoryRow[]; total: number }>(`/inventory?limit=100&page=${page}`);
        items.push(...r.data);
        if (items.length >= r.total || r.data.length === 0) break;
      }
      return NextResponse.json({ items });
    } catch (e) {
      return fail(e);
    }
  }

  return NextResponse.json({ error: "action tidak dikenal" }, { status: 400 });
}

// Mengisi/mengganti key dari panel. Key diuji dulu ke OmniToko; hanya key valid yang disimpan.
export async function PUT(req: Request) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as { api_key?: string } | null;
  const key = (body?.api_key ?? "").trim();
  if (!/^omtk_[A-Za-z0-9_-]{20,}$/.test(key)) {
    return NextResponse.json({ error: "Format API key tidak valid (harus diawali omtk_)" }, { status: 400 });
  }
  try {
    await omnitokoFetch("/ping", {}, key);
  } catch (e) {
    const msg = e instanceof OmnitokoError ? e.message : "Gagal menghubungi OmniToko";
    return NextResponse.json({ error: `Key ditolak OmniToko: ${msg}` }, { status: 400 });
  }
  try {
    saveOmnitokoKey(key);
  } catch {
    return NextResponse.json({ error: "Server tidak bisa menyimpan key (folder tidak dapat ditulis)" }, { status: 500 });
  }
  return NextResponse.json({ saved: true });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  deleteOmnitokoKey();
  return NextResponse.json({ deleted: true });
}

interface AdjustInput {
  variant_id: number;
  current: number;
  target: number;
  sku: string;
}

// Menyesuaikan stok di OmniToko. Idempotency key dibentuk dari transisi
// (stok_sekarang -> stok_target), jadi klik ulang tidak menggandakan koreksi.
export async function POST(req: Request) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as {
    warehouse_id?: number;
    reason_code?: string;
    adjustments?: AdjustInput[];
  } | null;
  const warehouseId = Number(body?.warehouse_id);
  const reason = (body?.reason_code ?? "").trim();
  const list = body?.adjustments ?? [];
  if (!Number.isInteger(warehouseId) || warehouseId <= 0 || !reason || list.length === 0 || list.length > 200) {
    return NextResponse.json({ error: "warehouse_id, reason_code, dan adjustments wajib diisi" }, { status: 400 });
  }

  const done: string[] = [];
  for (const a of list) {
    const delta = Math.trunc(a.target) - Math.trunc(a.current);
    if (!Number.isInteger(a.variant_id) || delta === 0 || a.target < 0) continue;
    try {
      await omnitokoFetch("/inventory/adjustments", {
        method: "POST",
        body: JSON.stringify({
          warehouse_id: warehouseId,
          variant_id: a.variant_id,
          delta,
          reason_code: reason,
          note: "Sinkron dari website Pisaupedia",
          idempotency_key: `pp-${a.variant_id}-${a.current}-${a.target}`,
        }),
      });
      done.push(a.sku);
    } catch (e) {
      const msg = e instanceof OmnitokoError ? e.message : "gagal";
      return NextResponse.json({ done, failed: { sku: a.sku, error: msg } }, { status: 207 });
    }
  }
  return NextResponse.json({ done });
}
