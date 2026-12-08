import { useId } from 'react';
import { BusLivery } from '../game/constants';

export interface BusCoachArtworkProps {
  livery: BusLivery;
  bodyColorHex?: number;
  stripeColorHex?: number;
  registrationNumber?: string;
  wheelStyleId?: string;
  headlightStyleId?: string;
  compact?: boolean;
  className?: string;
}

function hexToCss(num: number): string {
  return `#${(num & 0xffffff).toString(16).padStart(6, '0')}`;
}

function mixHex(hex: string, targetHex: string, amount: number): string {
  const parse = (h: string) => {
    const clean = h.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  };
  const [r1, g1, b1] = parse(hex);
  const [r2, g2, b2] = parse(targetHex);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * amount);
  return `#${[mix(r1, r2), mix(g1, g2), mix(b1, b2)]
    .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function BusCoachArtwork({
  livery,
  bodyColorHex,
  stripeColorHex,
  registrationNumber,
  wheelStyleId = 'steel',
  headlightStyleId = 'halogen',
  compact = false,
  className = '',
}: BusCoachArtworkProps) {
  const lampCss =
    headlightStyleId === 'xenon' ? '#bae6fd' : headlightStyleId === 'amber_drl' ? '#fbbf24' : '#fef08a';
  const uid = useId().replace(/:/g, '');
  const bodyHex = bodyColorHex !== undefined ? hexToCss(bodyColorHex) : livery.primaryColor;
  const stripeHex = stripeColorHex !== undefined ? hexToCss(stripeColorHex) : livery.accentColor;
  const roofHex = hexToCss(livery.roofColorHex);
  const bodyShade = mixHex(bodyHex, '#090d14', 0.36);
  const bodyHighlight = mixHex(bodyHex, '#ffffff', 0.22);

  const cat = livery.busCategory;
  const isMultiAxle = livery.id === 'private_luxury_volvo';
  const isSleeper = Boolean(livery.isSleeper);
  const isTownBus = cat === 'city_town' || livery.id === 'tnstc_town_metro';
  const isHillBus = cat === 'hill_bus' || livery.id === 'tnstc_nilgiri_hill';
  const hasAcPod = isMultiAxle || isSleeper || cat === 'setc_long' || livery.id === 'tnstc_deluxe';
  const hasRoofRack = isHillBus || cat === 'gov_ordinary' || livery.id === 'tnstc_express';
  const hasUnderfloorBays = cat === 'setc_long' || cat === 'private_operator' || livery.id === 'tnstc_deluxe';
  const regPlate = (registrationNumber || livery.defaultReg).slice(0, 14);

  const wheelPositions = isMultiAxle ? [76, 114, 286] : isHillBus ? [102, 274] : [92, 282];

  const renderWheel = (cx: number) => (
    <g key={cx} transform={`translate(${cx}, 109)`}>
      {/* Tire sidewall */}
      <circle cx="0" cy="0" r="18.5" fill="#11161f" stroke="#262e3d" strokeWidth="1.2" />
      <circle cx="0" cy="0" r="14.5" fill="#18202c" />
      {/* Rim style */}
      {wheelStyleId === 'chrome' ? (
        <>
          <circle cx="0" cy="0" r="11.2" fill={`url(#chromeRim-${uid})`} stroke="#f8fafc" strokeWidth="1" />
          <circle cx="0" cy="0" r="6.4" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="0.9" />
          <circle cx="0" cy="0" r="2.8" fill="#1e293b" />
        </>
      ) : wheelStyleId === 'alloy' ? (
        <>
          <circle cx="0" cy="0" r="11.2" fill="#1f2937" stroke="#d1d5db" strokeWidth="1.3" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="-1.4"
              y="-10.2"
              width="2.8"
              height="7.5"
              rx="1"
              fill="#e5e7eb"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="3.4" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.9" />
        </>
      ) : (
        <>
          <circle cx="0" cy="0" r="11" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.1" />
          <circle cx="0" cy="0" r="7.5" fill="#94a3b8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle
              key={deg}
              cx={Math.cos((deg * Math.PI) / 180) * 8.6}
              cy={Math.sin((deg * Math.PI) / 180) * 8.6}
              r="0.9"
              fill="#1e293b"
            />
          ))}
          <circle cx="0" cy="0" r="3.8" fill="#334155" />
        </>
      )}
    </g>
  );

  return (
    <svg
      viewBox="0 0 360 135"
      className={`w-full h-auto select-none ${className}`}
      role="img"
      aria-label={`${livery.name} side profile`}
    >
      <defs>
        <linearGradient id={`bodyGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bodyHighlight} />
          <stop offset="28%" stopColor={bodyHex} />
          <stop offset="82%" stopColor={bodyHex} />
          <stop offset="100%" stopColor={bodyShade} />
        </linearGradient>
        <linearGradient id={`glassGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="45%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={`chromeRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
      </defs>

      {/* Road contact shadow */}
      <ellipse cx="182" cy="126" rx="164" ry="5.5" fill="#000000" opacity="0.52" />

      {/* Roofline hardware: AC Condenser Pods or TNSTC Luggage Carrier */}
      {hasAcPod && (
        <g>
          <rect x="110" y="13" width="128" height="9" rx="3.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.8" />
          <line x1="126" y1="16" x2="222" y2="16" stroke="#64748b" strokeWidth="1" strokeDasharray="5 3" />
          <rect x="116" y="18" width="116" height="2" fill="#475569" opacity="0.65" />
        </g>
      )}
      {hasRoofRack && (
        <g opacity="0.9">
          <line x1={isHillBus ? '70' : '58'} y1="16.5" x2={isHillBus ? '245' : '255'} y2="16.5" stroke="#94a3b8" strokeWidth={isHillBus ? '1.8' : '1.4'} />
          <line x1={isHillBus ? '70' : '58'} y1="20.5" x2={isHillBus ? '245' : '255'} y2="20.5" stroke="#64748b" strokeWidth="1.2" />
          {[76, 112, 152, 198, 240].map((rx) => (
            <line key={rx} x1={rx} y1="16.5" x2={rx} y2="22" stroke="#cbd5e1" strokeWidth="1.3" />
          ))}
          {(isHillBus || cat === 'gov_ordinary') && (
            <path d="M 24 30 L 18 30 L 18 92 L 24 92" fill="none" stroke="#cbd5e1" strokeWidth="1.4" />
          )}
        </g>
      )}

      {/* Main Coach Shell */}
      <path
        d={
          isHillBus
            ? 'M 42 108 L 42 31 Q 42 21 52 21 L 310 21 Q 324 21 330 35 L 337 74 Q 339 96 334 108 L 42 108 Z'
            : 'M 24 108 L 24 31 Q 24 21 35 21 L 312 21 Q 326 21 332 35 L 339 74 Q 341 96 336 108 L 24 108 Z'
        }
        fill={`url(#bodyGrad-${uid})`}
        stroke="#e2e8f0"
        strokeOpacity="0.22"
        strokeWidth="1"
      />

      {/* Roof Cap Accent */}
      <path
        d="M 33 21 L 311 21 Q 320 21 325 27 L 26 27 Q 27 21 33 21 Z"
        fill={roofHex}
        opacity="0.92"
      />

      {/* Livery Waist Ribbon / Wave Stripe */}
      <path
        d="M 24 72 L 254 72 Q 282 72 302 64 L 336 64 L 338 74 L 304 74 Q 282 81 254 81 L 24 81 Z"
        fill={stripeHex}
      />
      <rect x="24" y="83.5" width="314" height="2.2" fill={livery.secondaryColor} opacity="0.88" />

      {/* Window Bays */}
      {isSleeper ? (
        <g>
          {/* Upper Sleeper Berths */}
          {[36, 77, 118, 159, 200, 241].map((wx) => (
            <rect
              key={`up-${wx}`}
              x={wx}
              y="29"
              width="36"
              height="16"
              rx="2.5"
              fill={`url(#glassGrad-${uid})`}
              stroke="#334155"
              strokeWidth="0.9"
            />
          ))}
          {/* Lower Sleeper Berths */}
          {[36, 77, 118, 159, 200, 241].map((wx) => (
            <rect
              key={`lo-${wx}`}
              x={wx}
              y="48"
              width="36"
              height="19"
              rx="2.5"
              fill={`url(#glassGrad-${uid})`}
              stroke="#334155"
              strokeWidth="0.9"
            />
          ))}
        </g>
      ) : (
        <g>
          {/* Panoramic / Passenger Side Windows */}
          {[36, 74, 112, 150, 188, 226].map((wx) => (
            <g key={wx}>
              <rect
                x={wx}
                y="32"
                width="34"
                height="32"
                rx="2.5"
                fill={`url(#glassGrad-${uid})`}
                stroke={isMultiAxle ? '#0f172a' : '#94a3b8'}
                strokeWidth={isMultiAxle ? '0.8' : '1.1'}
              />
              {/* Sliding upper sash on state-transport buses */}
              {!isMultiAxle && (
                <line x1={wx + 1.5} y1="43" x2={wx + 32.5} y2="43" stroke="#64748b" strokeWidth="0.8" />
              )}
              {/* Diagonal window reflection */}
              <polygon
                points={`${wx + 4},34 ${wx + 14},34 ${wx + 6},62 ${wx + 2},62`}
                fill="#ffffff"
                opacity="0.07"
              />
            </g>
          ))}
        </g>
      )}

      {/* Passenger Door + Driver Windscreen & Quarter Glass */}
      <g>
        {/* Front Entry Door */}
        <rect
          x="284"
          y="33"
          width="24"
          height="68"
          rx="2"
          fill={bodyShade}
          stroke="#0f172a"
          strokeOpacity="0.65"
          strokeWidth="1"
        />
        <rect x="287" y="37" width="18" height="31" rx="1.5" fill={`url(#glassGrad-${uid})`} />
        <line x1="296" y1="37" x2="296" y2="100" stroke="#090d14" strokeWidth="1" />

        {/* Raked Front Windshield */}
        <path
          d="M 312 31 L 327 31 Q 332 45 335 66 L 312 66 Z"
          fill={`url(#glassGrad-${uid})`}
          stroke="#475569"
          strokeWidth="0.9"
        />
        <polygon points="315,33 324,33 319,64 314,64" fill="#38bdf8" opacity="0.11" />
      </g>

      {/* Electronic Destination LED Board */}
      {!compact && (
        <g>
          <rect x="284" y="23.5" width="44" height="6.2" rx="1.5" fill="#090d14" stroke="#334155" strokeWidth="0.6" />
          <text
            x="306"
            y="28.1"
            textAnchor="middle"
            fill="#fbbf24"
            fontSize="4.2"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {livery.ledEnglish.slice(0, 12)}
          </text>
        </g>
      )}

      {/* Town Bus Twin Rear Passenger Exit Door */}
      {isTownBus && (
        <g>
          <rect x="44" y="33" width="24" height="68" rx="2" fill={bodyShade} stroke="#0f172a" strokeWidth="1" />
          <rect x="47" y="37" width="18" height="31" rx="1.5" fill={`url(#glassGrad-${uid})`} />
          <line x1="56" y1="37" x2="56" y2="100" stroke="#090d14" strokeWidth="1" />
        </g>
      )}

      {/* Luggage Bay Panel Lines & Lower Skirt */}
      {hasUnderfloorBays && (
        <g opacity="0.7">
          <rect x="136" y="88" width="44" height="17" rx="1.5" fill="none" stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1" />
          <rect x="184" y="88" width="44" height="17" rx="1.5" fill="none" stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1" />
          <rect x="155" y="95" width="8" height="2" rx="0.8" fill="#cbd5e1" />
          <rect x="203" y="95" width="8" height="2" rx="0.8" fill="#cbd5e1" />
        </g>
      )}

      {/* Side Mirror Arm */}
      <path d="M 332 40 L 344 40 L 344 54 L 339 54" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="342" y="42" width="4.5" height="11" rx="1.2" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.6" />

      {/* Bumpers, Lamps & Hill/Private Hardware */}
      <rect x={isHillBus ? '39' : '21'} y="100" width="12" height="9" rx="2" fill="#1e293b" />
      <rect x="328" y="99" width="13" height="10" rx="2" fill="#1e293b" />
      {isHillBus && (
        <>
          <rect x="339" y="95" width="5.5" height="12" rx="1.2" fill="#cbd5e1" stroke="#475569" strokeWidth="0.6" />
          <circle cx="337" cy="99" r="3.1" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />
        </>
      )}
      {cat === 'private_operator' && (
        <line x1="333" y1="86" x2="339" y2="84" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
      )}
      {/* Tail Lamp */}
      <rect x={isHillBus ? '42' : '24'} y="87" width="4.5" height="11" rx="1" fill="#ef4444" />
      {/* Front Headlamp */}
      <rect x="333" y="88" width="6" height="8" rx="1.5" fill={lampCss} />
      {/* Side Amber Clearance Lights */}
      {[56, 158, 254].map((mx) => (
        <rect key={mx} x={mx} y="103" width="4.5" height="2" rx="0.8" fill="#f59e0b" />
      ))}

      {/* Wheel Arches */}
      {wheelPositions.map((cx) => (
        <path
          key={`arch-${cx}`}
          d={`M ${cx - 22} 109 A 22 22 0 0 1 ${cx + 22} 109 Z`}
          fill="#070a10"
        />
      ))}

      {/* Wheels */}
      {wheelPositions.map(renderWheel)}

      {/* Compact Reg Tag on Lower Skirt */}
      {!compact && (
        <g>
          <rect x="36" y="92" width="60" height="10" rx="1.5" fill="#facc15" stroke="#090d14" strokeWidth="0.7" />
          <text
            x="66"
            y="99"
            textAnchor="middle"
            fill="#090d14"
            fontSize="6.2"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {regPlate}
          </text>
        </g>
      )}
    </svg>
  );
}
