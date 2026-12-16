"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Simple hardware blueprint — one sheet, 1500 × 1000 units. */

const W = 1500;
const H = 1000;

const SPECS: [string, string][] = [
  ["ESP32", "Controller (550)"],
  ["DHT22", "Temp/humidity (380)"],
  ["Soil Moisture", "Analog, DFRobot (670)"],
  ["Soil pH/NPK", "RS485 (2,291)"],
  ["LDR Module", "Light sensor (358)"],
  ["Relay", "Switching (480)"],
  ["5V Solar Panel", "5V output (387)"],
  ["TP4056", "Charger (392)"],
  ["18650 Battery", "3.7V Li-ion (425)"],
  ["Diode", "Protection (225)"],
  ["Battery Holder", "18650 holder (31)"],
  ["Wires", "M-M, M-F, F-F (543)"],
  ["GPS Module", "Location (1,000)"],
  ["Materials", "Plywood, screws, bolts, paint (3,000)"],
];

const NOTES = [
  "Enclosure: plywood, sanded & painted (not waterproof).",
  "Power: 5V solar panel → diode → TP4056 → 18650 battery.",
  "Communication: ESP32 Wi-Fi.",
  "Sensors: soil moisture, pH/NPK, DHT22, LDR, GPS.",
  "TP4056 charges one 3.7V cell — verify any 7.4V setup.",
  "Dimensions are approximate (mm).",
];

const LEGEND = [
  "ESP32 Dev Board",
  "DHT22 Sensor",
  "LDR Module",
  "Relay Module",
  "GPS Module",
  "TP4056 Module",
  "18650 Battery",
  "Battery Holder",
  "Protection Diode",
  "Wiring & Connectors",
];

function wrap(s: string, max: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of s.split(" ")) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/* ---------- small drawing helpers ---------- */

function Screw({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} className="s2 wf" />
      <line x1={x - r * 0.55} y1={y} x2={x + r * 0.55} y2={y} className="s1" />
      <line x1={x} y1={y - r * 0.55} x2={x} y2={y + r * 0.55} className="s1" />
    </g>
  );
}

function Leaf({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0,14 C0,6 0,2 1,-4" className="s2" />
      <path d="M0.5,2 C-2,-8 -11,-11 -17,-9 C-15,-1 -7,4 0.5,2 Z" className="s2 wf" />
      <path d="M1,-4 C3,-15 13,-20 20,-18 C18,-8 9,-3 1,-4 Z" className="s2 wf" />
      <path d="M0.5,2 C-5,-1 -9,-4 -13,-7" className="s1" />
      <path d="M1,-4 C6,-8 11,-12 16,-16" className="s1" />
    </g>
  );
}

function Label({ x, y, lines, tx, ty, anchor = "start" }: { x: number; y: number; lines: string[]; tx?: number; ty?: number; anchor?: "start" | "end" | "middle" }) {
  return (
    <g>
      {tx !== undefined && ty !== undefined && (
        <line x1={x + (anchor === "end" ? 6 : anchor === "start" ? -6 : 0)} y1={y - 5} x2={tx} y2={ty} className="s1" markerEnd="url(#dot)" />
      )}
      <text x={x} y={y} textAnchor={anchor} className="lbl">
        {lines.map((l, i) => (
          <tspan key={i} x={x} dy={i ? 17 : 0}>
            {l}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function DimH({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  return (
    <g>
      <line x1={x1} y1={y - 8} x2={x1} y2={y + 8} className="s1" />
      <line x1={x2} y1={y - 8} x2={x2} y2={y + 8} className="s1" />
      <line x1={x1} y1={y} x2={x2} y2={y} className="s1" markerStart="url(#ar)" markerEnd="url(#ar)" />
      <rect x={(x1 + x2) / 2 - label.length * 4.6} y={y - 11} width={label.length * 9.2} height={20} className="wf" />
      <text x={(x1 + x2) / 2} y={y + 5.5} textAnchor="middle" className="dim">
        {label}
      </text>
    </g>
  );
}

function DimV({ y1, y2, x, label }: { y1: number; y2: number; x: number; label: string }) {
  const cy = (y1 + y2) / 2;
  return (
    <g>
      <line x1={x - 8} y1={y1} x2={x + 8} y2={y1} className="s1" />
      <line x1={x - 8} y1={y2} x2={x + 8} y2={y2} className="s1" />
      <line x1={x} y1={y1} x2={x} y2={y2} className="s1" markerStart="url(#ar)" markerEnd="url(#ar)" />
      <rect x={x - 11} y={cy - label.length * 4.6} width={20} height={label.length * 9.2} className="wf" />
      <text transform={`translate(${x + 5.5} ${cy}) rotate(-90)`} textAnchor="middle" className="dim">
        {label}
      </text>
    </g>
  );
}

function ViewTag({ x, y, t }: { x: number; y: number; t: string }) {
  const w = t.length * 10.4 + 20;
  return (
    <g>
      <line x1={x - w / 2 + 10} y1={y + 7} x2={x + w / 2 - 10} y2={y + 7} className="s2" />
      <text x={x} y={y + 1} textAnchor="middle" className="tag">
        {t}
      </text>
    </g>
  );
}

function Num({ n, x, y, tx, ty }: { n: number; x: number; y: number; tx?: number; ty?: number }) {
  return (
    <g>
      {tx !== undefined && ty !== undefined && <line x1={x} y1={y} x2={tx} y2={ty} className="s1" markerEnd="url(#dot)" />}
      <circle cx={x} cy={y} r={11} className="s2 wf" />
      <text x={x} y={y + 4.5} textAnchor="middle" className="num">
        {n}
      </text>
    </g>
  );
}

function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const cols = 5;
  const rows = 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} className="s3 wf" />
      {Array.from({ length: cols - 1 }, (_, i) => (
        <line key={`c${i}`} x1={x + (w / cols) * (i + 1)} y1={y + 3} x2={x + (w / cols) * (i + 1)} y2={y + h - 3} className="s1" />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <line key={`r${i}`} x1={x + 3} y1={y + (h / rows) * (i + 1)} x2={x + w - 3} y2={y + (h / rows) * (i + 1)} className="s1" />
      ))}
    </g>
  );
}

function Gland({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 13} y={y} width={26} height={11} rx={2} className="s2 wf" />
      <rect x={x - 9} y={y + 11} width={18} height={14} rx={2} className="s2 wf" />
      <line x1={x - 9} y1={y + 18} x2={x + 9} y2={y + 18} className="s1" />
      <line x1={x - 4} y1={y + 25} x2={x - 4} y2={y + 36} className="s2" />
      <line x1={x + 4} y1={y + 25} x2={x + 4} y2={y + 36} className="s2" />
    </g>
  );
}

/* ---------- views ---------- */

function FrontView() {
  return (
    <g>
      {/* solar panel */}
      <line x1={190} y1={150} x2={190} y2={170} className="s2" />
      <line x1={280} y1={150} x2={280} y2={170} className="s2" />
      <Panel x={160} y={118} w={150} h={32} />
      {/* enclosure */}
      <rect x={110} y={170} width={250} height={300} rx={6} className="s3 wf" />
      <rect x={116} y={176} width={238} height={288} rx={4} className="s1" />
      <Screw x={128} y={188} />
      <Screw x={342} y={188} />
      <Screw x={128} y={452} />
      <Screw x={342} y={452} />
      <Leaf x={146} y={222} s={0.9} />
      <text x={172} y={226} className="eng">
        SMART SOIL MONITOR
      </text>
      <text x={172} y={244} className="small">
        Grow Smart. Grow Better.
      </text>
      {/* DHT22 vent */}
      <rect x={140} y={290} width={50} height={64} rx={4} className="s2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={149} y={300 + i * 10} width={32} height={4} rx={2} className="s1" />
      ))}
      {/* LDR window */}
      <circle cx={310} cy={300} r={11} className="s2" />
      <circle cx={310} cy={300} r={5} className="s1" />
      {/* vent slots */}
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={205} y={388 + i * 12} width={70} height={5} rx={2.5} className="s1" />
      ))}
      <Gland x={190} y={470} />
      <Gland x={280} y={470} />

      <DimV y1={170} y2={470} x={80} label="240 mm" />
      <DimH x1={110} x2={360} y={522} label="200 mm" />

      <Label x={380} y={132} lines={["5V Solar Panel"]} tx={311} ty={134} />
      <Label x={380} y={196} lines={["Plywood", "Enclosure"]} tx={360} ty={200} />
      <Label x={380} y={302} lines={["LDR Light", "Window"]} tx={322} ty={300} />
      <Label x={380} y={366} lines={["Air Vent", "(DHT22)"]} tx={190} ty={340} />
      <Label x={380} y={430} lines={["Vent Slots"]} tx={276} ty={414} />
      <Label x={98} y={494} lines={["Sensor Ports"]} tx={176} ty={492} anchor="end" />

      <ViewTag x={235} y={562} t="FRONT VIEW" />
    </g>
  );
}

function SideView() {
  return (
    <g>
      {/* panel on tilt */}
      <line x1={630} y1={170} x2={630} y2={152} className="s2" />
      <line x1={705} y1={170} x2={705} y2={128} className="s2" />
      <polygon points="612,160 722,122 724,129 614,167" className="s3 wf" />
      <text x={732} y={140} className="small">
        ≈30°
      </text>
      {/* body + cover */}
      <rect x={600} y={170} width={125} height={300} rx={4} className="s3 wf" />
      <rect x={591} y={170} width={9} height={300} rx={2} className="s3 wf" />
      <Screw x={612} y={188} r={5} />
      <Screw x={612} y={452} r={5} />
      <line x1={715} y1={176} x2={715} y2={464} className="s1 dash" />
      <Gland x={662} y={470} />

      <DimV y1={170} y2={470} x={560} label="240 mm" />
      <DimH x1={600} x2={725} y={522} label="100 mm" />
      <Label x={746} y={224} lines={["Removable", "Front Cover", "(screwed)"]} tx={596} ty={236} />

      <ViewTag x={662} y={562} t="SIDE VIEW" />
    </g>
  );
}

function Keyhole({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 18} y={y - 28} width={36} height={56} rx={6} className="s2 wf" />
      <rect x={x - 3.5} y={y - 6} width={7} height={20} rx={3.5} className="s2 wf" />
      <circle cx={x} cy={y - 6} r={6.2} className="wf" />
      <circle cx={x} cy={y - 6} r={7} className="s2" />
    </g>
  );
}

function RearView() {
  return (
    <g>
      <line x1={985} y1={150} x2={985} y2={170} className="s2" />
      <line x1={1065} y1={150} x2={1065} y2={170} className="s2" />
      <rect x={950} y={118} width={150} height={32} rx={2} className="s3 wf" />
      <rect x={1010} y={124} width={30} height={18} rx={3} className="s2 wf" />
      <rect x={900} y={170} width={250} height={300} rx={6} className="s3 wf" />
      <line x1={1025} y1={176} x2={1025} y2={464} className="s1 dash" />
      <Screw x={918} y={188} />
      <Screw x={1132} y={188} />
      <Screw x={918} y={452} />
      <Screw x={1132} y={452} />
      <Keyhole x={950} y={230} />
      <Keyhole x={1100} y={230} />
      <Keyhole x={950} y={410} />
      <Keyhole x={1100} y={410} />
      <Gland x={980} y={470} />
      <Gland x={1070} y={470} />

      <DimH x1={900} x2={1150} y={522} label="200 mm" />
      <DimV y1={224} y2={404} x={1190} label="≈145 mm" />
      <DimH x1={950} x2={1100} y={98} label="120 mm" />
      <Label x={880} y={436} lines={["Wall Mounting", "Brackets"]} tx={932} ty={420} anchor="end" />

      <ViewTag x={1025} y={562} t="REAR VIEW" />
    </g>
  );
}

function InternalView() {
  return (
    <g>
      {LEGEND.map((t, i) => (
        <g key={t}>
          <Num n={i + 1} x={40} y={612 + i * 27} />
          <text x={60} y={617 + i * 27} className="lbl">
            {t}
          </text>
        </g>
      ))}

      {/* enclosure, cover removed */}
      <rect x={225} y={590} width={410} height={268} rx={8} className="s3 wf" />
      <rect x={239} y={604} width={382} height={240} rx={4} className="s2" />

      {/* wires (behind boards) */}
      <g className="wire">
        <path d="M400,688 V712 H426" />
        <path d="M470,640 H530" />
        <path d="M470,668 H500 V722 H520" />
        <path d="M330,650 H324" />
        <path d="M290,690 V692" />
        <path d="M310,808 H330" />
        <path d="M388,808 H398 V820" />
        <path d="M480,844 V780 H462" />
        <path d="M555,844 V700 H470" />
      </g>

      {/* 1 ESP32 */}
      <rect x={330} y={620} width={140} height={68} rx={4} className="s3 wf" />
      {Array.from({ length: 14 }, (_, i) => (
        <g key={i}>
          <circle cx={342 + i * 8.6} cy={628} r={2} className="s1" />
          <circle cx={342 + i * 8.6} cy={680} r={2} className="s1" />
        </g>
      ))}
      <rect x={420} y={638} width={42} height={34} rx={2} className="s2 wf" />
      <text x={385} y={660} textAnchor="middle" className="part">
        ESP32
      </text>

      {/* 2 DHT22 */}
      <rect x={530} y={618} width={50} height={70} rx={4} className="s3 wf" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={538 + c * 12} y={630 + r * 12} width={8} height={6} rx={1} className="s1" />),
      )}

      {/* 3 LDR */}
      <rect x={520} y={706} width={84} height={32} rx={3} className="s3 wf" />
      <circle cx={588} cy={722} r={9} className="s2" />
      <rect x={530} y={714} width={16} height={16} rx={2} className="s1" />

      {/* 4 Relay */}
      <rect x={380} y={712} width={82} height={74} rx={4} className="s3 wf" />
      <rect x={394} y={724} width={46} height={44} rx={2} className="s2 wf" />
      <text x={417} y={751} textAnchor="middle" className="part">
        RELAY
      </text>

      {/* 5 GPS */}
      <rect x={252} y={614} width={72} height={60} rx={4} className="s3 wf" />
      <rect x={268} y={626} width={40} height={30} rx={2} className="s2 wf" />
      <text x={288} y={646} textAnchor="middle" className="part">
        GPS
      </text>

      {/* 6 TP4056 */}
      <rect x={330} y={790} width={58} height={36} rx={3} className="s3 wf" />
      <rect x={322} y={800} width={14} height={16} rx={2} className="s2 wf" />
      <text x={362} y={813} textAnchor="middle" className="partS">
        TP4056
      </text>

      {/* 7-8 battery + holder */}
      <rect x={254} y={692} width={56} height={142} rx={5} className="s3 wf" />
      <rect x={264} y={704} width={36} height={118} rx={10} className="s2 wf" />
      <rect x={274} y={698} width={16} height={6} rx={2} className="s2 wf" />
      <text transform="translate(287 763) rotate(-90)" textAnchor="middle" className="partS">
        18650
      </text>

      {/* 9 diode */}
      <line x1={398} y1={820} x2={442} y2={820} className="s2" />
      <polygon points="410,812 410,828 426,820" className="s2 wf" />
      <line x1={426} y1={812} x2={426} y2={828} className="s3" />

      {/* ports */}
      <Gland x={480} y={858} />
      <Gland x={555} y={858} />

      <Num n={1} x={400} y={600} tx={400} ty={620} />
      <Num n={2} x={606} y={640} tx={580} ty={644} />
      <Num n={3} x={612} y={760} tx={596} ty={736} />
      <Num n={4} x={490} y={800} tx={462} ty={770} />
      <Num n={5} x={240} y={600} tx={256} ty={616} />
      <Num n={6} x={318} y={846} tx={336} ty={824} />
      <Num n={7} x={330} y={740} tx={298} ty={740} />
      <Num n={8} x={240} y={704} tx={256} ty={716} />
      <Num n={9} x={450} y={846} tx={430} ty={824} />
      <Num n={10} x={520} y={770} tx={555} ty={770} />

      <ViewTag x={430} y={914} t="INTERNAL ELECTRONICS VIEW" />
    </g>
  );
}

function Sensors() {
  return (
    <g>
      {/* DHT22 */}
      <rect x={720} y={630} width={70} height={116} rx={6} className="s3 wf" />
      <circle cx={755} cy={644} r={6} className="s2" />
      {Array.from({ length: 6 }, (_, r) =>
        [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={729 + c * 14} y={660 + r * 13} width={10} height={7} rx={1.5} className="s1" />),
      )}
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={738 + i * 11.3} y1={746} x2={738 + i * 11.3} y2={796} className="s2" />
      ))}
      <DimH x1={720} x2={790} y={606} label="15 mm" />
      <DimV y1={630} y2={746} x={700} label="25 mm" />
      <text x={755} y={830} textAnchor="middle" className="cap">
        DHT22
      </text>
      <text x={755} y={848} textAnchor="middle" className="small">
        (Temperature &
      </text>
      <text x={755} y={864} textAnchor="middle" className="small">
        Humidity)
      </text>

      {/* Soil moisture */}
      <path d="M875,630 H925 V790 L900,816 L875,790 Z" className="s3 wf" />
      <rect x={889} y={620} width={22} height={12} rx={2} className="s2 wf" />
      <rect x={884} y={642} width={16} height={12} rx={1} className="s1" />
      <rect x={905} y={644} width={10} height={6} rx={1} className="s1" />
      <line x1={875} y1={680} x2={925} y2={680} className="s1 dash" />
      <path d="M884,692 H916 V780 L900,796 L884,780 Z" className="s1" />
      <DimH x1={875} x2={925} y={606} label="23 mm" />
      <DimV y1={630} y2={816} x={850} label="98 mm" />
      <text x={900} y={850} textAnchor="middle" className="cap">
        Soil Moisture Sensor
      </text>
      <text x={900} y={868} textAnchor="middle" className="small">
        (Analog – DFRobot)
      </text>

      {/* pH/NPK */}
      <line x1={1062} y1={600} x2={1062} y2={622} className="s3" />
      <line x1={1070} y1={600} x2={1070} y2={622} className="s3" />
      <rect x={1052} y={620} width={28} height={12} rx={2} className="s2 wf" />
      <rect x={1030} y={630} width={72} height={78} rx={8} className="s3 wf" />
      <text x={1066} y={666} textAnchor="middle" className="partS">
        pH/NPK
      </text>
      <text x={1066} y={682} textAnchor="middle" className="partS">
        RS485
      </text>
      {[1046, 1066, 1086].map((x) => (
        <path key={x} d={`M${x - 5},708 V800 L${x},812 L${x + 5},800 V708`} className="s2 wf" />
      ))}
      <DimV y1={708} y2={812} x={1124} label="≈68 mm" />
      <text x={1066} y={850} textAnchor="middle" className="cap">
        Soil pH/NPK Sensor
      </text>
      <text x={1066} y={868} textAnchor="middle" className="small">
        (RS485)
      </text>
    </g>
  );
}

function SpecTable() {
  const x0 = 1232;
  const x1 = 1484;
  const xm = 1350;
  let y = 104;
  const rows = SPECS.map(([a, b]) => {
    const la = wrap(a, 17);
    const lb = wrap(b, 20);
    const h = Math.max(la.length, lb.length) * 15 + 9;
    const r = { a: la, b: lb, y, h };
    y += h;
    return r;
  });
  const end = y;
  return (
    <g>
      <rect x={x0} y={20} width={x1 - x0} height={end + 34 - 20} className="s2 wf" />
      <text x={x0 + 10} y={44} className="th">
        HARDWARE SPECIFICATIONS
      </text>
      <text x={x0 + 10} y={62} className="small">
        (Your Components)
      </text>
      <line x1={x0} y1={74} x2={x1} y2={74} className="s2" />
      <text x={x0 + 8} y={94} className="thS">
        Component
      </text>
      <text x={xm + 8} y={94} className="thS">
        Specification (₱)
      </text>
      <line x1={x0} y1={104} x2={x1} y2={104} className="s2" />
      <line x1={xm} y1={74} x2={xm} y2={end} className="s1" />
      {rows.map((r, i) => (
        <g key={i}>
          {r.a.map((l, j) => (
            <text key={j} x={x0 + 8} y={r.y + 17 + j * 15} className="cell">
              {l}
            </text>
          ))}
          {r.b.map((l, j) => (
            <text key={j} x={xm + 8} y={r.y + 17 + j * 15} className="cell">
              {l}
            </text>
          ))}
          <line x1={x0} y1={r.y + r.h} x2={x1} y2={r.y + r.h} className="s1" />
        </g>
      ))}
      <text x={x0 + 8} y={end + 22} className="thS">
        TOTAL
      </text>
      <text x={x1 - 10} y={end + 22} textAnchor="end" className="thS">
        ₱10,732
      </text>
    </g>
  );
}

function Notes({ top }: { top: number }) {
  const x0 = 1232;
  const x1 = 1484;
  let y = top + 56;
  const items = NOTES.map((n, i) => {
    const lines = wrap(n, 27);
    const r = { i, lines, y };
    y += lines.length * 16 + 8;
    return r;
  });
  return (
    <g>
      <rect x={x0} y={top} width={x1 - x0} height={y - top - 4} className="s2 wf" />
      <text x={x0 + 10} y={top + 26} className="th">
        NOTES:
      </text>
      <line x1={x0} y1={top + 36} x2={x1} y2={top + 36} className="s1" />
      {items.map((r) => (
        <g key={r.i}>
          <text x={x0 + 10} y={r.y} className="cell">
            {r.i + 1}.
          </text>
          {r.lines.map((l, j) => (
            <text key={j} x={x0 + 28} y={r.y + j * 16} className="cell">
              {l}
            </text>
          ))}
        </g>
      ))}
    </g>
  );
}

const CSS = `
.bp text{font-family:var(--font-sans),"IBM Plex Sans",Helvetica,Arial,sans-serif;fill:#111}
.s1{fill:none;stroke:#111;stroke-width:1;stroke-linejoin:round;stroke-linecap:round}
.s2{fill:none;stroke:#111;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.s3{fill:none;stroke:#111;stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round}
.wf{fill:#fff}
.dash{stroke-dasharray:6 4}
.wire path{fill:none;stroke:#555;stroke-width:1.4;stroke-linejoin:round}
.title{font-size:34px;font-weight:600;letter-spacing:.3px}
.sub{font-size:20px}
.lbl{font-size:15px}
.small{font-size:12.5px}
.eng{font-size:17px;font-weight:600}
.dim{font-size:14px}
.tag{font-size:16px;font-weight:600;letter-spacing:.8px}
.num{font-size:12.5px;font-weight:600}
.part{font-size:13px;font-weight:600}
.partS{font-size:11px;font-weight:600}
.cap{font-size:15px;font-weight:600}
.th{font-size:16px;font-weight:600}
.thS{font-size:14px;font-weight:600}
.cell{font-size:12.5px}
.tk{font-size:14px;letter-spacing:.4px}
.tv{font-size:22px}
`;

/* ---------- product page ---------- */

const COST: [string, number][] = [
  ["Enclosure materials", 3000],
  ["Soil pH/NPK sensor", 2291],
  ["GPS module", 1000],
  ["Soil moisture sensor", 670],
  ["ESP32 dev board", 550],
  ["Connecting wires", 543],
  ["Relay module", 480],
  ["18650 battery", 425],
  ["TP4056 charger", 392],
  ["5V mini solar panel", 387],
  ["DHT22 sensor", 380],
  ["LDR module", 358],
  ["Diode", 225],
  ["Battery holder", 31],
];

const TECH: [string, string[]][] = [
  ["Controller", ["ESP32 development board", "Built-in Wi-Fi and Bluetooth"]],
  ["Soil", ["Capacitive soil moisture (DFRobot, analog)", "pH, nitrogen, phosphorus, potassium (RS485 probe)"]],
  ["Air", ["DHT22 temperature and relative humidity"]],
  ["Light", ["LDR light-intensity module"]],
  ["Location", ["GPS module"]],
  ["Switching", ["1 relay module for an external device"]],
  ["Power", ["5V mini solar panel", "Protection diode on the solar line", "TP4056 charging module"]],
  ["Battery", ["18650 rechargeable Li-ion, 3.7V nominal", "18650 battery holder"]],
  ["Enclosure", ["Plywood, sanded and painted", "Removable screwed front cover", "Not waterproof"]],
  ["Size", ["About 200 × 240 × 100 mm (W × H × D)"]],
  ["Mounting", ["Wall or post, using rear brackets"]],
];

const HIGHLIGHTS = [
  { img: "/4k-soil.jpeg", video: "/soil-4k.mp4", alt: "Soil probes in a seedling bed", b: "Two probes. Five soil readings.", t: "A capacitive moisture probe and an RS485 probe for pH, nitrogen, phosphorus and potassium go straight into the ground." },
  { img: "/4kfront.jpeg", alt: "Front of the monitor", b: "Reads the air, too.", t: "A DHT22 measures temperature and humidity through the front vent, and an LDR tracks how much light the crop gets." },
  { img: "/4kinside.jpeg", alt: "Inside the enclosure", b: "One brain inside.", t: "An ESP32 dev board reads every sensor and sends the data over its built-in Wi-Fi." },
  { img: "/side4k.jpeg", alt: "Side of the monitor with mounting brackets", b: "Runs on sunlight.", t: "A 5V mini solar panel charges an 18650 cell through a TP4056 module, so it can live out in the field." },
];

const IN_THE_BOX: [string, string][] = [
  ["Monitor unit", "The enclosure with every board, sensor and the battery already wired inside."],
  ["Soil pH/NPK probe", "RS485 probe with three steel pins for pH, nitrogen, phosphorus and potassium."],
  ["Soil moisture probe", "Capacitive probe with no exposed electrodes, so it lasts in wet soil."],
  ["Mounting screws", "For fixing the rear brackets to a wall or post."],
  ["User manual", "Setup, probe placement and reading the screen."],
];

const COMPONENTS: { name: string; role: string; group: string }[] = [
  { name: "ESP32 dev board", role: "Reads every sensor and sends the data over Wi-Fi.", group: "Brain" },
  { name: "Soil pH/NPK sensor", role: "pH, nitrogen, phosphorus and potassium over RS485.", group: "Soil" },
  { name: "Soil moisture sensor", role: "Capacitive, analog output.", group: "Soil" },
  { name: "DHT22 sensor", role: "Air temperature and relative humidity.", group: "Air" },
  { name: "LDR module", role: "How much light the crop gets.", group: "Light" },
  { name: "GPS module", role: "Tags each reading with where it was taken.", group: "Location" },
  { name: "Relay module", role: "Switches an external device such as a pump.", group: "Control" },
  { name: "5V mini solar panel", role: "Charges the battery during the day.", group: "Power" },
  { name: "TP4056 charger", role: "Safely charges one Li-ion cell.", group: "Power" },
  { name: "18650 battery", role: "3.7V rechargeable cell that runs it at night.", group: "Power" },
  { name: "Battery holder", role: "Holds the 18650 cell in place.", group: "Power" },
  { name: "Diode", role: "Stops the battery draining back into the panel.", group: "Power" },
  { name: "Connecting wires", role: "Male-to-male and male-to-female jumpers.", group: "Wiring" },
  { name: "Enclosure materials", role: "Plywood case with a removable front cover.", group: "Body" },
];

function Product() {
  const price = Object.fromEntries(COST) as Record<string, number>;
  return (
    <section id="product" className="sec">
      <div className="wrap">
        <p className="kicker">The kit</p>
        <h2 className="h2">Everything in one box.</h2>
        <p className="lede">
          Open it, push two probes into the soil, mount the monitor on a post. <b>Readings show on the screen and go out over Wi-Fi.</b>
        </p>
      </div>
      <div className="kit-hero">
        <img className="kit-img" src="/product-kit.jpg" alt="Smart Soil Monitor Kit: the monitor unit, soil pH/NPK probe, soil moisture probe, user manual and screws in front of the kit box" />
      </div>
      <div className="wrap">
        <h3 className="kit-h3">In the box</h3>
        <ol className="kit-box">
          {IN_THE_BOX.map(([n, d], i) => (
            <li key={n}>
              <span className="kit-num">{String(i + 1).padStart(2, "0")}</span>
              <b>{n}</b>
              <span>{d}</span>
            </li>
          ))}
        </ol>
        <h3 className="kit-h3">Components inside</h3>
        <div className="comp-grid">
          {COMPONENTS.map((c) => (
            <div key={c.name} className="comp">
              <span className="comp-group">{c.group}</span>
              <b>{c.name}</b>
              <span className="comp-role">{c.role}</span>
              {price[c.name] != null && <span className="comp-price">₱{price[c.name].toLocaleString("en-PH")}</span>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Highlights() {
  const secRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sec = secRef.current;
    const track = trackRef.current;
    if (!sec || !track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sec.classList.add("hl-static");
      return;
    }
    let dist = 0;
    let raf = 0;
    const layout = () => {
      dist = Math.max(0, track.scrollWidth - window.innerWidth);
      sec.style.height = `calc(100svh - 44px + ${dist}px)`;
      update();
    };
    const update = () => {
      raf = 0;
      const top = sec.getBoundingClientRect().top - 44;
      const p = dist ? Math.min(1, Math.max(0, -top / dist)) : 0;
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    layout();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", layout);
    const ro = new ResizeObserver(layout);
    ro.observe(track);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", layout);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <section id="highlights" className="hl-pin gray" ref={secRef}>
      <div className="hl-sticky">
        <div className="wrap">
          <h2 className="h2 hl-title">Get the highlights.</h2>
        </div>
        <div className="hl-track" ref={trackRef}>
          {HIGHLIGHTS.map((h) => (
            <figure key={h.b} className="hl-card">
              {"video" in h && h.video ? (
                <video src={h.video} poster={h.img} autoPlay muted loop playsInline aria-label={h.alt} />
              ) : (
                <img src={h.img} alt={h.alt} />
              )}
              <figcaption>
                <b>{h.b}</b> {h.t}
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="wrap">
          <div className="hl-progress">
            <div ref={barRef} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Hero() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) v.play().catch(() => {});
  };
  return (
    <section id="overview" className="hero">
      <video ref={videoRef} src="/smart_soil_monitor_4k_v4.mp4" poster="/smart_soil_monitor_4k_v4-poster.jpg" autoPlay muted loop playsInline aria-label="Smart Soil Monitor product film" />
      <div className="hero-shade" />
      <div className="hero-copy">
        <p className="eyebrow">Smart Soil Monitor</p>
        <h1 className="headline">
          Grow smart.
          <br />
          Grow better.
        </h1>
      </div>
      <div className="hero-cta">
        <span>Built for ₱10,732</span>
        <a href="#cost" className="btn">
          See the build
        </a>
      </div>
      <button className="sound" onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
        {muted ? (
          <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l4 6M21 9l-4 6" /></svg>
        ) : (
          <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
        )}
      </button>
    </section>
  );
}

const NAV_LINKS: [string, string][] = [
  ["#highlights", "Highlights"],
  ["#product", "Kit"],
  ["#sensors", "Sensors"],
  ["#power", "Power"],
  ["#design", "Design"],
  ["#blueprint", "Blueprint"],
  ["#specs", "Specs"],
  ["#cost", "Cost"],
];

function Nav() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <nav className={open ? "gnav open" : "gnav"} aria-label="Sections">
      <div className="gnav-bar">
        <a href="#overview" className="gnav-logo" aria-label="Smart Soil Monitor" onClick={() => setOpen(false)}>
          <svg viewBox="-20 -22 42 38">
            <path d="M0,14 C0,6 0,2 1,-4" />
            <path d="M0.5,2 C-2,-8 -11,-11 -17,-9 C-15,-1 -7,4 0.5,2 Z" />
            <path d="M1,-4 C3,-15 13,-20 20,-18 C18,-8 9,-3 1,-4 Z" />
          </svg>
          <span className="gnav-name">Smart Soil Monitor</span>
        </a>
        <div className="gnav-links">
          {NAV_LINKS.map(([h, t]) => (
            <a key={h} href={h}>
              {t}
            </a>
          ))}
        </div>
        <button className="gnav-menu" aria-expanded={open} aria-controls="gnav-panel" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          <span />
          <span />
        </button>
      </div>
      <div id="gnav-panel" className="gnav-panel" hidden={!open}>
        {NAV_LINKS.map(([h, t]) => (
          <a key={h} href={h} onClick={() => setOpen(false)}>
            {t}
          </a>
        ))}
      </div>
    </nav>
  );
}

export default function Page() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [fs, setFs] = useState(false);

  const toggleFs = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.getElementById("blueprint")?.requestFullscreen?.();
  }, []);

  useEffect(() => {
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const download = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(W));
    clone.setAttribute("height", String(H));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([clone.outerHTML], { type: "image/svg+xml" }));
    a.download = "smart-soil-monitor-blueprint.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const maxCost = COST[0][1];

  // Apple-style reveal: content fades up once as it enters the viewport.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sel = [
      ".sec .kicker", ".sec .h2", ".sec .lede", ".fine", ".stats > div", ".tile", ".flow-step",
      ".split > img", ".feat li", ".kit-img", ".kit-box li", ".comp", ".spec > div", ".bar", ".closing-img",
      ".cta-row", ".sheet svg",
    ].join(",");
    const els = Array.from(document.querySelectorAll<HTMLElement>(sel));
    let pending: HTMLElement[] = [];
    for (const el of els) {
      const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.matches(sel)) : [];
      const idx = Math.max(0, sibs.indexOf(el));
      el.style.setProperty("--d", `${Math.min(idx * 90, 540)}ms`);
      el.classList.add("rv");
      pending.push(el);
    }
    let raf = 0;
    const check = () => {
      raf = 0;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      pending = pending.filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.88 && r.left < vw * 0.95 && r.right > 0) {
          el.classList.add("in");
          return false;
        }
        return true;
      });
      if (!pending.length) stop();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    const stop = () => {
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    check();
    return () => {
      stop();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <main className="app">
      <Nav />
      <Hero />
      <Highlights />
      <Product />

      {/* why */}
      <section id="why" className="sec">
        <div className="wrap">
          <p className="kicker">Why it matters</p>
          <h2 className="h2">Know your soil. Don’t guess it.</h2>
          <p className="lede">
            Watering and fertilizing by feel wastes water, money and harvests. <b>Smart Soil Monitor puts soil moisture, pH and the three main nutrients next to air temperature, humidity and light</b>, and tags each reading with
            its location. <b>It all comes from one solar-powered box</b> you can mount on a post at the edge of the field.
          </p>
          <div className="stats">
            <div><span className="big">9</span><span>readings from one box</span></div>
            <div><span className="big">5</span><span>sensors in the field</span></div>
            <div><span className="big">14</span><span>parts on the bill of materials</span></div>
            <div><span className="big">₱10.7K</span><span>total build cost</span></div>
          </div>
        </div>
      </section>

      {/* sensors */}
      <section id="sensors" className="sec dark">
        <div className="wrap">
          <p className="kicker">Sensors</p>
          <h2 className="h2">Five senses. One field.</h2>
          <div className="tiles">
            <div className="tile span2">
              <p className="t-label">Soil pH/NPK probe · RS485</p>
              <p className="t-big">4 in 1</p>
              <p className="t-cap">pH, nitrogen, phosphorus and potassium from a single probe with three metal pins.</p>
            </div>
            <div className="tile">
              <p className="t-label">Soil moisture · DFRobot</p>
              <p className="t-big">Capacitive</p>
              <p className="t-cap">Analog output, with no exposed electrodes to corrode in wet soil.</p>
            </div>
            <div className="tile">
              <p className="t-label">Air · DHT22</p>
              <p className="t-big">−40 to 80°C</p>
              <p className="t-cap">Temperature range, plus 0–100% relative humidity.¹</p>
            </div>
            <div className="tile">
              <p className="t-label">Light · LDR module</p>
              <p className="t-big">Sun & shade</p>
              <p className="t-cap">Tracks light intensity through the day.</p>
            </div>
            <div className="tile">
              <p className="t-label">Location · GPS module</p>
              <p className="t-big">Pinned</p>
              <p className="t-cap">Every reading carries where it was taken.</p>
            </div>
            <div className="tile span2 img">
              <img src="/4k-ads.jpeg" alt="Both soil probes in a seedling bed" />
            </div>
            <div className="tile">
              <p className="t-label">Control · Relay module</p>
              <p className="t-big">1 switch</p>
              <p className="t-cap">Can switch an external device, like a pump. The load is up to you.²</p>
            </div>
          </div>
        </div>
      </section>

      {/* power */}
      <section id="power" className="sec">
        <div className="wrap">
          <p className="kicker">Power</p>
          <h2 className="h2">Runs on sunshine.</h2>
          <p className="lede">
            <b>No outlet, no extension cord.</b> A small solar panel on top charges the battery during the day, and the battery keeps the monitor running.
          </p>
          <div className="flow">
            {[
              ["5V", "Mini solar panel", "Mounted on top, tilted to the sun."],
              ["Diode", "Protection", "Stops current flowing back into the panel."],
              ["TP4056", "Charger", "Charges a single Li-ion cell."],
              ["18650", "Battery", "3.7V rechargeable cell in a holder."],
              ["ESP32", "Electronics", "Powers the board and sensors."],
            ].map(([a, b, c], i, arr) => (
              <div key={a} className="flow-step">
                <span className="big">{a}</span>
                <b>{b}</b>
                <span>{c}</span>
                {i < arr.length - 1 && <i aria-hidden>→</i>}
              </div>
            ))}
          </div>
          <p className="fine">The TP4056 charges one 3.7V cell. A 7.4V two-cell setup needs a different charger, so check this before building.³</p>
        </div>
      </section>

      {/* inside */}
      <section id="inside" className="sec gray">
        <div className="wrap split">
          <img src="/4kinside.jpeg" alt="Electronics inside the enclosure" className="rounded" />
          <div>
            <p className="kicker">Inside</p>
            <h2 className="h2 sm">Everything in its place.</h2>
            <ul className="feat">
              <li><b>ESP32 dev board.</b> Reads every sensor and handles Wi-Fi.</li>
              <li><b>TP4056 + 18650.</b> Charging module and rechargeable cell in a holder.</li>
              <li><b>GPS module.</b> Mounted near the top for a clear view of the sky.</li>
              <li><b>Relay module.</b> Ready to switch an external device.</li>
              <li><b>Protection diode.</b> On the solar input line.</li>
              <li><b>Jumper wiring.</b> Male-to-male, male-to-female and female-to-female.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* design */}
      <section id="design" className="sec">
        <div className="wrap split rev">
          <div>
            <p className="kicker">Design</p>
            <h2 className="h2 sm">Made by hand. Made to fix.</h2>
            <ul className="feat">
              <li><b>Plywood enclosure.</b> Cut, sanded and painted by our team.</li>
              <li><b>About 200 × 240 × 100 mm.</b> Small enough for a fence post.</li>
              <li><b>Removable front cover.</b> Four screws, and everything is in reach.</li>
              <li><b>Wall or post mounting.</b> Brackets on the back.</li>
              <li><b>Two cable ports.</b> One for each soil probe, on the bottom.</li>
              <li><b>Honest about weather.</b> Painted plywood isn’t waterproof, so give it shelter from rain.</li>
            </ul>
          </div>
          <img src="/side4k.jpeg" alt="Side view of the enclosure" className="rounded" />
        </div>
      </section>

      {/* blueprint */}
      <section className="sec gray tight">
        <div className="wrap">
          <p className="kicker">Blueprint</p>
          <div className="bp-head">
            <h2 className="h2">Every part, on paper.</h2>
            <div className="chrome">
              <button onClick={toggleFs}>{fs ? "Exit full screen" : "Full screen"}</button>
              <button onClick={download}>Download SVG</button>
              <button className="solid" onClick={() => window.print()}>
                Print
              </button>
            </div>
          </div>
        </div>
      </section>
      <section id="blueprint" className="sheet">
        <p className="bp-hint">Swipe to explore the blueprint · pinch to zoom</p>
        <div className="bp-scroll">
        <svg ref={svgRef} className="bp" viewBox="6 14 1488 912" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Smart Soil Monitor hardware design blueprint">
          <style>{CSS}</style>
          <defs>
            <marker id="ar" viewBox="0 0 10 6" refX="10" refY="3" markerWidth="10" markerHeight="6" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0,0 L10,3 L0,6 Z" fill="#111" />
            </marker>
            <marker id="dot" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="3" fill="#111" />
            </marker>
          </defs>
          <rect x={0} y={0} width={W} height={H} fill="#fff" />
          <FrontView />
          <SideView />
          <RearView />
          <InternalView />
          <Sensors />
          <SpecTable />
          <Notes top={540} />
        </svg>
        </div>
      </section>

      {/* specs */}
      <section id="specs" className="sec">
        <div className="wrap">
          <h2 className="h2">Tech specs.</h2>
          <dl className="spec">
            {TECH.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  {v.map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* cost */}
      <section id="cost" className="sec gray">
        <div className="wrap">
          <p className="kicker">Cost</p>
          <h2 className="h2">Built for ₱10,732.</h2>
          <p className="lede">
            That’s <b>about ₱1,533 each</b> for our team of seven. Here’s where every peso went.
          </p>
          <div className="bars">
            {COST.map(([k, v]) => (
              <div key={k} className="bar">
                <span className="bar-k">{k}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(v / maxCost) * 100}%` }} />
                </span>
                <span className="bar-v">₱{v.toLocaleString("en-PH")}</span>
              </div>
            ))}
            <div className="bar total">
              <span className="bar-k">Total</span>
              <span className="bar-track" />
              <span className="bar-v">₱10,732</span>
            </div>
          </div>
        </div>
      </section>

      {/* closing */}
      <section className="sec dark center">
        <div className="wrap">
          <img src="/4kproduct.jpeg" alt="Smart Soil Monitor" className="rounded closing-img" />
          <h2 className="h2">Grow smart. Grow better.</h2>
          <div className="cta-row">
            <a href="#overview" className="btn">Watch the film</a>
            <button className="btn ghost" onClick={download}>Download blueprint</button>
          </div>
        </div>
      </section>

      <footer className="foot">
        <div className="wrap">
          <ol>
            <li>Sensor ranges are from the component makers’ published specs. Real accuracy depends on the module and on calibration.</li>
            <li>The relay’s load isn’t specified yet. Check the module’s ratings before connecting anything.</li>
            <li>Battery, charger and supply voltages need electrical checking before assembly. Dimensions are approximate.</li>
          </ol>
          <p>Smart Soil Monitor · University capstone project · 2026</p>
        </div>
      </footer>

      <style>{PAGE_CSS}</style>
    </main>
  );
}

const PAGE_CSS = `
html{scroll-behavior:smooth;scroll-padding-top:44px}
.rv{opacity:0;transform:translateY(48px);transition:opacity 1.1s cubic-bezier(.25,.1,.25,1) var(--d,0ms),transform 1.1s cubic-bezier(.16,1,.3,1) var(--d,0ms)}
.rv.in{opacity:1;transform:none}
.split > img.rv,.closing-img.rv,.tile.img.rv,.sheet svg.rv{transform:translateY(32px) scale(.96)}
.split > img.rv.in,.closing-img.rv.in,.tile.img.rv.in,.sheet svg.rv.in{transform:none}
.bar.rv .bar-fill{transform:scaleX(0);transform-origin:left;transition:transform 1.4s cubic-bezier(.16,1,.3,1) calc(var(--d,0ms) + 200ms)}
.bar.rv.in .bar-fill{transform:none}
.hero-copy,.hero-cta{animation:heroRise 1.4s cubic-bezier(.16,1,.3,1) both}
.hero-copy{animation-delay:.2s}
.hero-cta{animation-delay:.6s}
@keyframes heroRise{from{opacity:0;transform:translateY(36px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.rv,.rv.in{opacity:1;transform:none;transition:none}.hero-copy,.hero-cta{animation:none}}
body{background:#fff;overflow-x:hidden}
.app{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",var(--font-sans),"Helvetica Neue",sans-serif;color:#1d1d1f;-webkit-font-smoothing:antialiased}
.app img{display:block;max-width:100%}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}

.gnav{position:sticky;top:0;z-index:30;background:rgba(22,22,23,.82);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);padding-top:env(safe-area-inset-top)}
.gnav-bar{height:44px;display:flex;align-items:center;justify-content:center;gap:clamp(14px,3.2vw,40px);padding:0 max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left))}
.gnav-links{display:flex;gap:clamp(14px,3.2vw,40px)}
.gnav a{color:rgba(255,255,255,.8);font-size:12px;letter-spacing:-.01em;text-decoration:none;white-space:nowrap}
.gnav a:hover{color:#fff}
.gnav-logo{display:flex;align-items:center;gap:8px}
.gnav-logo svg{width:18px;height:18px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linejoin:round;display:block}
.gnav-name{display:none;font-size:14px!important;font-weight:600;color:#f5f5f7}
.gnav-menu{display:none;width:44px;height:44px;margin-right:-12px;border:0;background:none;cursor:pointer;position:relative}
.gnav-menu span{position:absolute;left:14px;right:14px;height:1.5px;background:#f5f5f7;border-radius:1px}
.gnav-menu span:first-child{top:18px}
.gnav-menu span:last-child{top:25px}
.gnav.open .gnav-menu span:first-child{top:21.5px;transform:rotate(45deg)}
.gnav.open .gnav-menu span:last-child{top:21.5px;transform:rotate(-45deg)}
.gnav-panel{display:none}

.hero{position:relative;height:calc(100vh - 44px);height:calc(100svh - 44px);min-height:520px;background:#000;color:#f5f5f7;overflow:hidden}
.hero video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.8) 100%)}
.hero-copy{position:absolute;left:clamp(24px,6.2vw,120px);bottom:clamp(40px,9vh,110px)}
.eyebrow{margin:0 0 8px;font-size:clamp(22px,2.4vw,40px);font-weight:600;letter-spacing:-.015em}
.headline{margin:0;font-size:clamp(56px,8.4vw,150px);line-height:.98;font-weight:700;letter-spacing:-.045em}
.hero-cta{position:absolute;right:clamp(20px,6.2vw,120px);bottom:clamp(40px,9vh,110px);display:flex;align-items:center;gap:22px;padding:8px 8px 8px 26px;border-radius:999px;background:rgba(42,42,45,.75);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);font-size:clamp(15px,1.2vw,19px);font-weight:600}
.btn{display:inline-block;background:#0071e3;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:17px;font-weight:400;border:0;cursor:pointer;font-family:inherit}
.btn:hover{background:#0077ed}
.btn.ghost{background:rgba(41,151,255,.14);color:#2997ff;border:0}
.btn.ghost:hover{background:rgba(41,151,255,.1)}
.sound{position:absolute;top:18px;right:clamp(20px,3vw,40px);width:40px;height:40px;border-radius:50%;border:0;background:rgba(42,42,45,.75);display:grid;place-items:center;cursor:pointer}
.sound svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}

.sec{padding:clamp(80px,12vw,150px) 0}
.sec.tight{padding:clamp(64px,8vw,100px) 0 32px}
.sec.gray{background:#f5f5f7}
.sec.dark{background:#000;color:#f5f5f7}
.sec.center{text-align:center}
.kicker{margin:0 0 10px;font-size:clamp(17px,1.6vw,21px);font-weight:600;color:#86868b}
.dark .kicker{color:#86868b}
.h2{margin:0 0 clamp(32px,4vw,56px);font-size:clamp(40px,5.6vw,80px);line-height:1.04;font-weight:600;letter-spacing:-.03em}
.h2.sm{font-size:clamp(36px,4.2vw,56px);margin-bottom:28px}
.lede{max-width:820px;margin:0 0 56px;font-size:clamp(19px,1.9vw,26px);line-height:1.38;color:#86868b;font-weight:500;letter-spacing:-.01em}
.lede b{color:#1d1d1f;font-weight:600}
.dark .lede b{color:#f5f5f7}
.fine{margin:36px 0 0;font-size:14px;color:#86868b;line-height:1.5;max-width:720px}

.hl-pin{position:relative;background:#f5f5f7}
.hl-sticky{position:sticky;top:44px;height:calc(100vh - 44px);height:calc(100svh - 44px);overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:clamp(18px,3vh,36px)}
.hl-title{margin:0}
.hl-track{display:flex;gap:24px;width:max-content;padding:0 max(24px,calc((100vw - 1032px)/2));will-change:transform}
.hl-card{flex:0 0 auto;width:min(72vw,calc((100svh - 300px) * 16 / 9),820px);margin:0;background:none;border:0;border-radius:0}
.hl-card img,.hl-card video{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border:0;border-radius:0;outline:0}
.hl-card figcaption{padding:18px 4px 0;font-size:clamp(15px,1.4vw,20px);line-height:1.4;color:#6e6e73;font-weight:500;max-width:720px}
.hl-card b{color:#1d1d1f;font-weight:600}
.hl-progress{height:3px;background:#dcdce1;border-radius:2px;overflow:hidden;max-width:240px}
.hl-progress div{height:100%;background:#1d1d1f;transform:scaleX(0);transform-origin:left}
.hl-static{height:auto!important;padding:96px 0}
.hl-static .hl-sticky{position:static;height:auto;overflow:visible}
.hl-static .hl-track{width:auto;overflow-x:auto;transform:none!important}

.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;padding-top:8px}
.stats div{display:flex;flex-direction:column;gap:6px;font-size:17px;color:#6e6e73;font-weight:500}
.big{font-size:clamp(44px,5vw,72px);font-weight:600;letter-spacing:-.035em;line-height:1;color:#1d1d1f}

.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.tile{background:#1d1d1f;border-radius:0;padding:34px 32px 36px;display:flex;flex-direction:column;justify-content:flex-end;min-height:280px}
.tile.span2{grid-column:span 2}
.tile.img{padding:0;overflow:hidden}
.tile.img img{width:100%;height:100%;object-fit:cover}
.t-label{margin:0 0 auto;font-size:15px;color:#86868b;font-weight:600}
.t-big{margin:28px 0 10px;font-size:clamp(38px,4.4vw,64px);font-weight:600;letter-spacing:-.035em;line-height:1;color:#f5f5f7}
.t-cap{margin:0;font-size:17px;line-height:1.4;color:#a1a1a6;font-weight:500}

.flow{display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.flow-step{position:relative;background:#f5f5f7;border-radius:0;padding:28px 22px;display:flex;flex-direction:column;gap:6px;font-size:15px;color:#6e6e73;line-height:1.4}
.flow-step .big{font-size:clamp(28px,2.8vw,40px);margin-bottom:8px}
.flow-step b{color:#1d1d1f;font-size:17px}
.flow-step i{position:absolute;right:-14px;top:50%;transform:translateY(-50%);font-style:normal;color:#86868b;font-size:18px;z-index:1}

.split{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(32px,5vw,72px);align-items:center}
.split.rev{grid-template-columns:1fr 1.1fr}
.rounded{border-radius:0;width:100%;aspect-ratio:4/3;object-fit:cover}
.feat{list-style:none;margin:0;padding:0;display:grid;gap:18px}
.feat li{font-size:clamp(17px,1.5vw,19px);line-height:1.45;color:#6e6e73;font-weight:500}
.feat b{color:#1d1d1f;font-weight:600}

.sheet{position:relative;height:calc(100vh - 44px);height:calc(100svh - 44px);background:#fff;border:0}
.bp-scroll{width:100%;height:100%}
.sheet svg{width:100%;height:100%;display:block}
.bp-hint{display:none}
.bp-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}
.chrome{display:flex;gap:8px;margin-bottom:clamp(32px,4vw,56px)}
.sheet:fullscreen{height:100vh}
.chrome button{font-size:13px;padding:7px 13px;border-radius:8px;border:0;background:rgba(255,255,255,.95);color:#111;cursor:pointer;font-family:inherit}
.chrome button:hover{background:#f4f3f0}
.chrome .solid{background:#111;color:#fff;border-color:#111}

.spec{margin:0}
.spec div{display:grid;grid-template-columns:220px 1fr;gap:24px;padding:18px 0}
.spec dt{font-size:19px;font-weight:600}
.spec dd{margin:0;display:flex;flex-direction:column;gap:6px;font-size:17px;color:#424245;line-height:1.4}

.bars{display:grid;gap:12px}
.bar{display:grid;grid-template-columns:200px 1fr 90px;gap:18px;align-items:center;font-size:16px}
.bar-k{color:#1d1d1f;font-weight:500}
.bar-track{height:12px;border-radius:6px;background:#e8e8ed;overflow:hidden}
.bar-fill{display:block;height:100%;border-radius:6px;background:#1d1d1f}
.bar-v{text-align:right;font-variant-numeric:tabular-nums;color:#424245}
.bar.total{padding-top:14px;margin-top:6px;font-weight:600}
.bar.total .bar-track{background:none}
.bar.total .bar-v{color:#1d1d1f;font-size:19px}

.closing-img{max-width:760px;margin:0 auto 56px;aspect-ratio:16/9}
.cta-row{display:flex;gap:16px;justify-content:center;flex-wrap:wrap}

.foot{background:#f5f5f7;color:#6e6e73;font-size:12px;line-height:1.5;padding:28px 0 40px}
.foot ol{margin:0 0 18px;padding-left:18px;display:grid;gap:8px;padding-bottom:6px}

a:focus-visible,button:focus-visible{outline:2px solid #0071e3;outline-offset:3px}

.kit-hero{max-width:1440px;margin:0 auto clamp(48px,6vw,80px);padding:0 24px}
.kit-img{display:block;width:100%;height:auto}
.kit-h3{margin:0 0 22px;font-size:clamp(24px,2.4vw,32px);font-weight:600;letter-spacing:-.02em}
.kit-box{list-style:none;margin:0 0 clamp(56px,7vw,96px);padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:28px}
.kit-box li{display:flex;flex-direction:column;gap:6px;font-size:15px;line-height:1.45;color:#6e6e73}
.kit-box b{font-size:17px;color:#1d1d1f;font-weight:600}
.kit-num{font-size:13px;font-weight:600;color:#34a853;letter-spacing:.04em}
.comp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
.comp{background:#f5f5f7;padding:22px 22px 20px;display:flex;flex-direction:column;gap:6px;min-height:150px}
.comp b{font-size:17px;font-weight:600;color:#1d1d1f}
.comp-group{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#86868b}
.comp-role{font-size:14px;line-height:1.45;color:#6e6e73;flex:1}
.comp-price{font-size:14px;font-weight:600;color:#1d1d1f;margin-top:8px}
@media (max-width:900px){
  .kit-box{grid-template-columns:repeat(2,1fr)}
  .gnav-bar{justify-content:space-between}
  .gnav-links{display:none}
  .gnav-name{display:inline}
  .gnav-menu{display:block}
  .gnav.open .gnav-panel{display:flex;flex-direction:column;padding:6px 24px 22px;max-height:calc(100svh - 44px);overflow-y:auto}
  .gnav-panel a{font-size:24px;font-weight:600;color:#f5f5f7;padding:10px 0;letter-spacing:-.02em}
  .sheet{height:auto}
  .bp-hint{display:block;margin:0;padding:14px 24px 6px;font-size:13px;color:#86868b}
  .bp-scroll{height:auto;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:12px}
  .sheet svg{width:1100px;max-width:none;height:auto}
  .tile{min-height:200px;padding:26px 24px 28px}
  .bp-head .chrome{margin-bottom:28px}
  .stats{grid-template-columns:repeat(2,1fr)}
  .tiles{grid-template-columns:1fr 1fr}
  .tile.span2{grid-column:span 2}
  .flow{grid-template-columns:1fr 1fr}
  .flow-step i{display:none}
  .split,.split.rev{grid-template-columns:1fr}
  .spec div{grid-template-columns:1fr;gap:8px}
  .bar{grid-template-columns:130px 1fr 70px;font-size:14px}
}
@media (max-width:600px){
  .kit-box{grid-template-columns:1fr}
  .kit-hero{padding:0}
  .wrap{padding:0 20px}
  .sec{padding:72px 0}
  .tiles{grid-template-columns:1fr}
  .tile{min-height:0}
  .t-big{margin-top:20px}
  .flow{grid-template-columns:1fr}
  .lede{margin-bottom:36px}
  .stats{gap:28px 16px}
  .bar{grid-template-columns:110px 1fr 62px;gap:10px;font-size:13px}
  .hl-card{width:min(84vw,calc((100svh - 330px) * 16 / 9))}
  .hl-card figcaption{font-size:16px}
  .headline{font-size:clamp(46px,14vw,64px)}
  .eyebrow{font-size:20px}
  .sound{top:14px}
  .chrome{flex-wrap:wrap}
  .hero-cta{padding:6px 6px 6px 18px;gap:12px;font-size:15px;bottom:max(20px,env(safe-area-inset-bottom))}
  .hero-cta .btn{padding:10px 18px;font-size:15px}
  .tile.span2{grid-column:auto}
  .hero-cta{left:20px;right:20px;justify-content:space-between;bottom:max(20px,env(safe-area-inset-bottom))}
  .hero-copy{bottom:110px}
}
@media print{
  @page{size:landscape;margin:0}
  .app > *:not(#blueprint){display:none!important}
  .sheet{height:auto;border:0}
  .chrome{display:none}
}
`;
