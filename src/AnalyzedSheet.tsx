import { useEffect, useRef, useState } from "react";
import type { SheetGeometry } from "./omrGeometry";
import { useI18n } from "./i18n";

export function AnalyzedSheet({ pages, selected, onSelect }: {
  pages: SheetGeometry[]; selected: number; onSelect: (index: number) => void;
}) {
  const { t } = useI18n();
  const pageIndex = pages.findIndex(page => page.regions.some(r => r.index === selected));
  const page = pages[pageIndex];
  const [imageUrl, setImageUrl] = useState("");
  const active = useRef<SVGRectElement>(null);
  useEffect(() => {
    if (!page) { setImageUrl(""); return; }
    const url = URL.createObjectURL(new Blob([new Uint8Array(page.image)], { type: "image/png" }));
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [page]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [selected, pageIndex]);
  if (!page) return null;
  return <div className="analyzed-sheet">
    <div className="schematic-label">{t("Vista analizada")} · {t("Página")} {pageIndex + 1} / {pages.length}</div>
    <svg viewBox={`0 0 ${page.width} ${page.height}`} aria-label={t("Compases detectados en la hoja")}>
      {imageUrl && <image href={imageUrl} width={page.width} height={page.height}/>}
      {page.regions.map(region => <rect key={region.index}
        ref={region.index === selected ? active : undefined}
        x={region.x} y={region.y} width={region.width} height={region.height}
        className={region.index === selected ? "region active-region" : "region"}
        role="button" tabIndex={0} aria-label={`${t("Seleccionar compás")} ${region.index + 1}`}
        aria-pressed={region.index === selected}
        onClick={() => onSelect(region.index)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(region.index); } }}
      />)}
    </svg>
  </div>;
}
