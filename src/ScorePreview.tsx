import { useEffect, useRef } from "react";
import type { Ref } from "react";
import type { Measure, Score, ScoreNote } from "./musicDocument";
import { pianoPointerHandlers, tapPiano } from "./pianoAudio";
import { localizedNote, useI18n } from "./i18n";
import { handColor } from "./scoreTimeline";

const figures: Record<string, string> = {
  maxima: "Máxima", long: "Longa", breve: "Breve", whole: "Redonda", half: "Blanca",
  quarter: "Negra", eighth: "Corchea", "16th": "Semicorchea", "32nd": "Fusa", "64th": "Semifusa",
  "128th": "Semifusa de 128"
};
function figure(note: ScoreNote) {
  const fallback = note.duration >= 4 ? "whole" : note.duration >= 2 ? "half" :
    note.duration >= 1 ? "quarter" : note.duration >= 0.5 ? "eighth" : note.duration >= 0.25 ? "16th" : "32nd";
  return figures[note.type || fallback] ?? note.type;
}
function durationLabel(duration: number, language: string) {
  return Number(duration.toFixed(3)).toLocaleString(language, { maximumFractionDigits: 3 });
}

// A compact schematic for MusicXML imports, which have no source image.
type Upcoming = { staff: number; onset: number } | null;

export function ScorePreview({ measure, upcoming = null, onSelectNote, diagramRef }: {
  measure: Measure; upcoming?: Upcoming; onSelectNote: (onset: number, staff: number) => void; diagramRef?: Ref<SVGSVGElement>;
}) {
  const { t, language } = useI18n();
  const times = [...new Set(measure.notes.map(n => n.onset))].sort((a, b) => a - b);
  const width = Math.max(420, 95 + times.length * 35);
  return <div className="score-schematic">
    <svg ref={diagramRef} viewBox={`0 0 ${width} 174`} role="group" aria-label={`${t("Vista de notas del compás")} ${measure.number}`}>
      <rect x="5" y="8" width={width - 10} height="145" rx="8" fill="#f3edff" stroke="#805cdb" strokeWidth="2"/>
      {[0, 1].map(staff => <g key={staff}>
        {Array.from({ length: 5 }, (_, i) => <line key={i} x1="12" x2={width - 12} y1={24 + staff * 82 + i * 8} y2={24 + staff * 82 + i * 8} stroke="#888398" strokeWidth="1"/>)}
        <text x="19" y={staff === 0 ? 57 : 132} fontSize="32" fill="#504765">{staff === 0 ? "𝄞" : "𝄢"}</text>
      </g>)}
      <line x1="12" x2="12" y1="24" y2="138" stroke="#888398"/>
      <line x1={width - 12} x2={width - 12} y1="24" y2="138" stroke="#888398"/>
      {measure.notes.filter(n => n.staff === 1 || n.staff === 2).map((n, i) => {
        const match = /^(Do|Re|Mi|Fa|Sol|La|Si)[♯♭]*(\d+)$/.exec(n.name);
        const steps: Record<string, number> = { Do: 0, Re: 1, Mi: 2, Fa: 3, Sol: 4, La: 5, Si: 6 };
        const degree = match ? Number(match[2]) * 7 + steps[match[1]] : 0;
        const bottom = n.staff === 1 ? 4 * 7 + 2 : 2 * 7 + 4;
        const y = 56 + (n.staff - 1) * 82 - (degree - bottom) * 4;
        const x = 66 + times.indexOf(n.onset) * (width - 94) / Math.max(1, times.length - 1);
        const color = handColor(n.staff, n.onset, measure, upcoming?.onset ?? null);
        const isUpcoming = upcoming?.onset === n.onset;
        const order = [...new Set(measure.notes.filter(note => note.staff === n.staff).map(note => note.onset))].sort((a, b) => a - b).indexOf(n.onset) + 1;
        const pointer = pianoPointerHandlers(n.midi);
        return <g key={i} className={`playable-svg ${isUpcoming ? "upcoming-note" : ""}`} role="button" tabIndex={0} aria-label={`${t("Tocar")} ${localizedNote(n.name, language)}${isUpcoming ? `, ${t("Nota actual")}` : ""}`}
          {...pointer} onPointerDown={e => { if (e.button === 0) onSelectNote(n.onset, n.staff); pointer.onPointerDown(e); }}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); onSelectNote(n.onset, n.staff); tapPiano(n.midi); } }}>
          <rect x={x - 10} y={y - 12} width="20" height="22" fill="transparent"/>
          {isUpcoming && <ellipse className="upcoming-halo" cx={x} cy={y} rx="8" ry="6"/>}
          {Array.from({ length: 8 }, (_, j) => j + 1).map(j => {
            const top = 24 + (n.staff - 1) * 82 - j * 8;
            const low = 56 + (n.staff - 1) * 82 + j * 8;
            return <g key={j}>
              {y <= top && <line x1={x - 9} x2={x + 9} y1={top} y2={top} stroke="#888398"/>}
              {y >= low && <line x1={x - 9} x2={x + 9} y1={low} y2={low} stroke="#888398"/>}
            </g>;
          })}
          <ellipse cx={x} cy={y} rx="6" ry="4" transform={`rotate(-18 ${x} ${y})`} fill={color}/>
          {n.type !== "whole" && n.type !== "breve" && n.duration < 4 && <line x1={x + 5} x2={x + 5} y1={y} y2={y - 24} stroke={color} strokeWidth="1.8"/>}
          {(n.type === "eighth" || n.type === "16th" || n.type === "32nd" || n.type === "64th") &&
            <path d={`M ${x + 5} ${y - 24} q 10 5 4 14`} fill="none" stroke={color} strokeWidth="2"/>}
          <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill="#39304c" stroke="white" strokeWidth="3" paintOrder="stroke">{order}</text>
          <title>{localizedNote(n.name, language)}</title>
        </g>;
      })}
    </svg>
    <details className="figure-details">
    <summary>{t("Notas en el compás")} · {measure.notes.length}</summary>
    <div className="figure-list">
      {[1, 2].map(staff => {
        const notes = measure.notes.filter(n => n.staff === staff).sort((a, b) => a.onset - b.onset);
        const times = [...new Set(notes.map(n => n.onset))];
        return <div key={staff} className="figure-staff">
          <strong>{t(staff === 1 ? "Mano derecha" : "Mano izquierda")}</strong>
          {notes.length ? notes.map((note, i) => <button type="button"
            className={`figure-row playable-row ${upcoming?.onset === note.onset ? "upcoming-row" : ""}`} key={i}
            aria-label={`${t("Tocar")} ${localizedNote(note.name, language)}, ${t(figure(note))}`} {...pianoPointerHandlers(note.midi)}
            onPointerDown={e => { if (e.button === 0) onSelectNote(note.onset, staff); pianoPointerHandlers(note.midi).onPointerDown(e); }}
            onClick={e => { if (e.detail === 0) { onSelectNote(note.onset, staff); tapPiano(note.midi); } }}>
            <span className="figure-order" style={{ background: handColor(staff, note.onset, measure, upcoming?.onset ?? null) }}>{times.indexOf(note.onset) + 1}</span>
            <span>{localizedNote(note.name, language)}</span><span>{t(figure(note))}{note.dots > 0 ? ` · ${t("con puntillo")}` : ""}</span>
            <span>{durationLabel(note.duration, language)} {t("pulsos de negra")}</span>
          </button>) : <span className="figure-empty">{t("Sin notas")}</span>}
        </div>;
      })}
    </div>
    </details>
  </div>;
}

export function SchematicScore({ score, selected, onSelect, upcoming, onSelectNote }: {
  score: Score; selected: number; onSelect: (index: number) => void; upcoming: Upcoming;
  onSelectNote: (index: number, onset: number, staff: number) => void;
}) {
  const { t } = useI18n();
  const viewport = useRef<HTMLDivElement>(null);
  const diagram = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const container = viewport.current;
    const target = diagram.current;
    if (!container || !target) return;
    function focusDiagram() {
      if (!container || !target) return;
      const frame = container.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      if (rect.top < frame.top + 4 || rect.bottom > frame.bottom - 4) {
        container.scrollTop += rect.top - frame.top - Math.max(4, (frame.height - rect.height) / 2);
      }
    }
    focusDiagram();
    const observer = new ResizeObserver(focusDiagram);
    observer.observe(container);
    observer.observe(target);
    return () => observer.disconnect();
  }, [selected, upcoming?.onset]);
  return <div className="schematic-score" ref={viewport}>
    {score.measures.map((measure, index) => <section key={index}
      className={`schematic-card ${index === selected ? "current" : ""}`}>
      <button className="schematic-select" aria-pressed={index === selected} onClick={() => onSelect(index)}>
        {t("Compás")} {measure.number}
      </button>
      <ScorePreview measure={measure} upcoming={index === selected ? upcoming : null} diagramRef={index === selected ? diagram : undefined}
        onSelectNote={(onset, staff) => onSelectNote(index, onset, staff)}/>
    </section>)}
  </div>;
}
