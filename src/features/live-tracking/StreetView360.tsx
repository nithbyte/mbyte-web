"use client";

import React from "react";
import { Compass, ExternalLink, Eye, Loader2, X } from "lucide-react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const HAS_KEY = !!KEY && !/your_google_maps_api_key/i.test(KEY);

/**
 * Google's embeddable 360° panorama for a point. With a Maps Embed API key
 * we use the official Embed API; without one we use the keyless panorama
 * embed, which Google also serves for iframes.
 */
export function streetViewEmbedUrl(lat: number, lng: number, heading = 0) {
  if (HAS_KEY) {
    const p = new URLSearchParams({ key: KEY!, location: `${lat},${lng}`, heading: String(Math.round(heading)), pitch: "0", fov: "90", radius: "200" } as any);
    return `https://www.google.com/maps/embed/v1/streetview?${p.toString()}`;
  }
  return `https://www.google.com/maps?layer=c&cbll=${lat},${lng}&cbp=12,${Math.round(heading)},0,0,0&output=svembed`;
}

export function streetViewLink(lat: number, lng: number, heading = 0) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}&heading=${Math.round(heading)}`;
}

export function StreetView360Dialog({
  open,
  onClose,
  name,
  lat,
  lng,
  heading,
  capturedAt,
  accuracy,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  lat: number | null;
  lng: number | null;
  heading?: number | null;
  capturedAt?: string | null;
  accuracy?: number | null;
}) {
  const [loaded, setLoaded] = React.useState(false);
  const [h, setH] = React.useState(heading ?? 0);
  React.useEffect(() => {
    if (open) {
      setLoaded(false);
      setH(heading ?? 0);
    }
  }, [open, lat, lng, heading]);
  if (lat == null || lng == null) return null;
  return (
    <Modal isOpen={open} onClose={onClose} title={`Where is ${name.split(" ")[0]}? — 360° street view`} description={`Last GPS fix ${capturedAt ? new Date(capturedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}${accuracy != null ? ` · ±${Math.round(accuracy)} m` : ""} · ${lat.toFixed(5)}, ${lng.toFixed(5)}`} maxWidth="2xl">
      <div className="space-y-3">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-slate-900">
          {!loaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading the street-level panorama…
            </div>
          )}
          <iframe
            key={`${lat},${lng},${h}`}
            title={`Street view near ${name}`}
            src={streetViewEmbedUrl(lat, lng, h)}
            className="absolute inset-0 h-full w-full border-0"
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={() => setLoaded(true)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Face:</span>
            {[
              ["N", 0],
              ["E", 90],
              ["S", 180],
              ["W", 270],
            ].map(([l, d]) => (
              <Button key={l} size="sm" variant={h === d ? "primary" : "outline"} className="h-7 w-8 px-0 text-[11px]" onClick={() => setH(d as number)}>
                {l}
              </Button>
            ))}
            <span className="ml-1 text-[11px] text-slate-400">Drag inside the view to look around.</span>
          </div>
          <div className="flex items-center gap-2">
            <a href={streetViewLink(lat, lng, h)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <ExternalLink className="h-3.5 w-3.5 text-[#FF6B00]" /> Open in Google Maps
            </a>
            <Button size="sm" variant="ghost" onClick={onClose}><X className="mr-1 h-3.5 w-3.5" />Close</Button>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Imagery is the nearest Google Street View panorama to the rep&apos;s live GPS position (within ~200 m); it shows the place, not the person. If the area has no coverage the view will be blank — use <strong>Open in Google Maps</strong> for satellite.
        </p>
      </div>
    </Modal>
  );
}

export function WhereIsButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button size="sm" variant="primary" onClick={onClick} disabled={disabled} className="h-8 gap-1 text-xs" title={disabled ? "No GPS position yet" : "See 360° street view at the current location"}>
      <Eye className="h-3.5 w-3.5" /> Where are they? (360°)
    </Button>
  );
}
