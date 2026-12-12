import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from './lib/supabase';
import { Badge, Btn, Card, when } from './ui';

interface Courier {
  courier_id: string;
  vehicle_types: string[] | null;
  latitude: number | null;
  longitude: number | null;
  location_updated_at: string | null;
  membership_expires_at: string | null;
}
interface Call {
  id: string;
  courier_type: string;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  status: string;
  created_at: string;
}
type Names = Map<string, { full_name: string; phone: string }>;

const STATUS: Record<string, string> = {
  searching: 'Kurye aranıyor',
  scheduled: 'Planlandı',
  accepted: 'Kabul edildi',
  agreed: 'Anlaşıldı',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
  expired: 'Süresi doldu'
};
const REFRESH_MS = 10_000;
// 5 dakikadan eski konum "güncel değil" sayılır
const stale = (t: string | null) => !t || Date.now() - new Date(t).getTime() > 5 * 60_000;

export default function Live() {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [calls, setCalls] = useState<Call[]>([]);
  const [names, setNames] = useState<Names>(new Map());
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<Date | null>(null);

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([
      supabase
        .from('courier_status')
        .select('courier_id, vehicle_types, latitude, longitude, location_updated_at, membership_expires_at')
        .eq('is_online', true),
      supabase
        .from('courier_requests')
        .select('id, courier_type, pickup_address, pickup_lat, pickup_lng, dropoff_address, status, created_at')
        .order('created_at', { ascending: false })
        .limit(30)
    ]);
    const err = c.error ?? r.error;
    if (err) return setError(err.message);
    setError('');
    const list = (c.data ?? []) as Courier[];
    setCouriers(list);
    setCalls((r.data ?? []) as Call[]);
    setUpdated(new Date());
    if (list.length) {
      const { data } = await supabase.from('profiles').select('id, full_name, phone').in('id', list.map((x) => x.courier_id));
      setNames(new Map((data ?? []).map((p) => [p.id, p])));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      // Sekme görünmüyorsa sorgu atma
      if (mapEl.current?.offsetParent) load();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!mapEl.current || map.current) return;
    map.current = L.map(mapEl.current).setView([38.42, 27.14], 11); // İzmir
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
      // OSM, Referer'sız istekleri engeller; sayfa genelindeki no-referrer yalnız karolar için gevşetilir (sadece origin gider)
      referrerPolicy: 'strict-origin-when-cross-origin'
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    const points: [number, number][] = [];
    // Ad kullanıcı girdisidir: HTML olarak değil metin olarak yazılır
    const tip = (text: string) => {
      const el = document.createElement('span');
      el.textContent = text;
      return el;
    };
    couriers.forEach((c) => {
      if (c.latitude == null || c.longitude == null) return;
      points.push([c.latitude, c.longitude]);
      L.circleMarker([c.latitude, c.longitude], {
        radius: 9,
        color: '#fff',
        weight: 2,
        fillColor: stale(c.location_updated_at) ? '#94a3b8' : '#ff6600',
        fillOpacity: 1
      })
        .bindTooltip(tip(names.get(c.courier_id)?.full_name ?? 'Kurye'))
        .addTo(layer.current!);
    });
    calls
      .filter((r) => (r.status === 'searching' || r.status === 'accepted') && r.pickup_lat != null && r.pickup_lng != null)
      .forEach((r) => {
        points.push([r.pickup_lat!, r.pickup_lng!]);
        L.circleMarker([r.pickup_lat!, r.pickup_lng!], { radius: 7, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 })
          .bindTooltip(tip(`Çağrı: ${r.pickup_address}`))
          .addTo(layer.current!);
      });
    if (points.length && !fitted.current) {
      fitted.current = true;
      map.current.fitBounds(L.latLngBounds(points).pad(0.3), { maxZoom: 14 });
    }
  }, [couriers, calls, names]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Canlı takip</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {couriers.length} çevrimiçi kurye · 10 saniyede bir yenilenir{updated ? ` · ${updated.toLocaleTimeString('tr-TR')}` : ''}
          </p>
        </div>
        <Btn tone="plain" onClick={load}>
          Yenile
        </Btn>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div ref={mapEl} className="h-[380px] w-full rounded-2xl border border-slate-200 overflow-hidden relative z-0" />
      <p className="text-xs text-slate-500">Turuncu: kurye · Gri: konumu 5 dakikadan eski · Mavi: açık çağrının alım noktası</p>

      <h2 className="font-bold text-slate-900">Çevrimiçi kuryeler</h2>
      {!couriers.length && <p className="text-sm text-slate-500">Şu an çevrimiçi kurye yok.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {couriers.map((c) => (
          <Card key={c.courier_id}>
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-slate-900">{names.get(c.courier_id)?.full_name ?? '—'}</p>
              <Badge warn={stale(c.location_updated_at)}>{stale(c.location_updated_at) ? 'Konum eski' : 'Güncel'}</Badge>
            </div>
            <p className="text-sm text-slate-600">
              {names.get(c.courier_id)?.phone ?? ''} · {c.vehicle_types?.join(', ') || '—'}
              <br />
              Son konum: {when(c.location_updated_at)}
            </p>
            {c.latitude != null && c.longitude != null && (
              <Btn tone="plain" onClick={() => map.current?.setView([c.latitude!, c.longitude!], 16)}>
                Haritada göster
              </Btn>
            )}
          </Card>
        ))}
      </div>

      <h2 className="font-bold text-slate-900">Son çağrılar</h2>
      {!calls.length && <p className="text-sm text-slate-500">Çağrı yok.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {calls.map((r) => (
          <Card key={r.id}>
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-slate-900">{r.courier_type}</p>
              <Badge warn={r.status === 'searching'}>{STATUS[r.status] ?? r.status}</Badge>
            </div>
            <p className="text-sm text-slate-600 break-words">
              {r.pickup_address} → {r.dropoff_address}
              <br />
              {when(r.created_at)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
