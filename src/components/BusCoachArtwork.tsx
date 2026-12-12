import { useId } from 'react';
import { BusLivery, getBusDesignSpec } from '../game/constants';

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

  const cat = livery.busCategory || 'gov_ordinary';
  const designSpec = getBusDesignSpec(livery);
  const isMiniBus = cat === 'mini_bus';
  const isLowFloor = cat === 'low_floor_city';
  const isExpress = cat === 'gov_express';
  const isMultiAxle = livery.id === 'private_luxury_volvo';
  const isSleeper = Boolean(livery.isSleeper);
  const isTownBus = cat === 'city_town' || livery.id === 'tnstc_town_metro';
  const isHillBus = cat === 'hill_bus' || livery.id === 'tnstc_nilgiri_hill';
  const hasAcPod = isMultiAxle || isSleeper || isLowFloor || cat === 'setc_long' || livery.id === 'tnstc_deluxe';
  const hasRoofRack = isHillBus || cat === 'gov_ordinary' || livery.id === 'tnstc_express';
  const hasUnderfloorBays = cat === 'setc_long' || cat === 'private_operator' || livery.id === 'tnstc_deluxe';
  const regPlate = (registrationNumber || livery.defaultReg).slice(0, 14);

  const leftX = isMiniBus ? 82 : isHillBus ? 42 : 24;
  const roofY = isSleeper ? 15 : isMiniBus ? 24 : 21;
  const sillY = isLowFloor ? 114 : isHillBus ? 105 : 108;
  const wheelY = isMiniBus ? 111 : 109;
  const wheelR = isMiniBus ? 16 : 18.5;

  const wheelPositions = isMultiAxle
    ? [76, 114, 286]
    : isMiniBus
      ? [126, 284]
      : isHillBus
        ? [102, 274]
        : [92, 282];

  const renderWheel = (cx: number) => (
    <g key={cx} transform={`translate(${cx}, ${wheelY})`}>
      <circle cx="0" cy="0" r={wheelR} fill="#11161f" stroke="#262e3d" strokeWidth="1.2" />
      <circle cx="0" cy="0" r={wheelR - 4} fill="#18202c" />
      {wheelStyleId === 'chrome' ? (
        <>
          <circle cx="0" cy="0" r={wheelR - 7.3} fill={`url(#chromeRim-${uid})`} stroke="#f8fafc" strokeWidth="1" />
          <circle cx="0" cy="0" r="6.0" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="0.9" />
          <circle cx="0" cy="0" r="2.6" fill="#1e293b" />
        </>
      ) : wheelStyleId === 'alloy' || wheelStyleId === 'gold' ? (
        <>
          <circle
            cx="0"
            cy="0"
            r={wheelR - 7.3}
            fill="#1f2937"
            stroke={wheelStyleId === 'gold' ? '#f59e0b' : '#d1d5db'}
            strokeWidth="1.3"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="-1.4"
              y={-(wheelR - 8.3)}
              width="2.8"
              height="7"
              rx="1"
              fill={wheelStyleId === 'gold' ? '#fcd34d' : '#e5e7eb'}
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="3.2" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.9" />
        </>
      ) : (
        <>
          <circle cx="0" cy="0" r={wheelR - 7.5} fill="#cbd5e1" stroke="#64748b" strokeWidth="1.1" />
          <circle cx="0" cy="0" r={wheelR - 11} fill="#94a3b8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle
              key={deg}
              cx={Math.cos((deg * Math.PI) / 180) * (wheelR - 9.8)}
              cy={Math.sin((deg * Math.PI) / 180) * (wheelR - 9.8)}
              r="0.85"
              fill="#1e293b"
            />
          ))}
          <circle cx="0" cy="0" r="3.5" fill="#334155" />
        </>
      )}
    </g>
  );

  const shellPath = isMiniBus
    ? `M ${leftX} ${sillY} L ${leftX} 34 Q ${leftX} ${roofY} 92 ${roofY} L 308 ${roofY} Q 322 ${roofY} 329 38 L 336 75 Q 338 96 333 ${sillY} L ${leftX} ${sillY} Z`
    : isLowFloor
      ? `M ${leftX} ${sillY} L ${leftX} 29 Q ${leftX} ${roofY} 33 ${roofY} L 316 ${roofY} Q 331 ${roofY} 335 38 L 339 82 Q 340 104 337 ${sillY} L ${leftX} ${sillY} Z`
      : `M ${leftX} ${sillY} L ${leftX} ${roofY + 10} Q ${leftX} ${roofY} ${leftX + 11} ${roofY} L 312 ${roofY} Q 326 ${roofY} 332 ${roofY + 14} L 339 74 Q 341 96 336 ${sillY} L ${leftX} ${sillY} Z`;

  const standardWindowXs = isMiniBus
    ? [94, 132, 170, 208]
    : isLowFloor
      ? [36, 74, 112, 198, 236]
      : [36, 74, 112, 150, 188, 226];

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
      <ellipse
        cx={isMiniBus ? 210 : 182}
        cy="126"
        rx={isMiniBus ? 132 : 164}
        ry="5.5"
        fill="#000000"
        opacity="0.52"
      />

      {/* Roofline hardware: AC Pods, Express Fairing, or TNSTC Luggage Carrier */}
      {hasAcPod && (
        <g>
          <rect
            x={isLowFloor ? '104' : '110'}
            y={isSleeper ? '7' : '13'}
            width={isLowFloor ? '138' : '128'}
            height="8.5"
            rx="3.5"
            fill={isLowFloor ? '#e0f2fe' : '#cbd5e1'}
            stroke="#64748b"
            strokeWidth="0.8"
          />
          <line
            x1="126"
            y1={isSleeper ? '10' : '16'}
            x2="222"
            y2={isSleeper ? '10' : '16'}
            stroke="#64748b"
            strokeWidth="1"
            strokeDasharray="5 3"
          />
        </g>
      )}
      {isExpress && !hasAcPod && (
        <path d="M 255 21 Q 290 13 316 21 Z" fill={roofHex} stroke="#94a3b8" strokeWidth="0.6" />
      )}
      {hasRoofRack && (
        <g opacity="0.9">
          <line
            x1={isHillBus ? '70' : '58'}
            y1="16.5"
            x2={isHillBus ? '245' : '255'}
            y2="16.5"
            stroke="#94a3b8"
            strokeWidth={isHillBus ? '1.8' : '1.4'}
          />
          <line
            x1={isHillBus ? '70' : '58'}
            y1="20.5"
            x2={isHillBus ? '245' : '255'}
            y2="20.5"
            stroke="#64748b"
            strokeWidth="1.2"
          />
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
        d={shellPath}
        fill={`url(#bodyGrad-${uid})`}
        stroke="#e2e8f0"
        strokeOpacity="0.22"
        strokeWidth="1"
      />

      {/* Roof Cap Accent */}
      <path
        d={`M ${leftX + 9} ${roofY} L 311 ${roofY} Q 320 ${roofY} 325 ${roofY + 6} L ${leftX + 2} ${roofY + 6} Q ${leftX + 3} ${roofY} ${leftX + 9} ${roofY} Z`}
        fill={roofHex}
        opacity="0.92"
      />

      {/* Low-Floor Kneeling Dark Skirt Trim */}
      {isLowFloor && (
        <rect x={leftX} y="106" width={337 - leftX} height="8" rx="1" fill="#0f172a" opacity="0.72" />
      )}

      {/* Livery Waist Ribbon / Wave Stripe */}
      <path
        d={`M ${leftX} 74 L 254 74 Q 282 74 302 66 L 336 66 L 338 75 L 304 75 Q 282 82 254 82 L ${leftX} 82 Z`}
        fill={stripeHex}
      />
      <rect x={leftX} y="84" width={338 - leftX} height="2.2" fill={livery.secondaryColor} opacity="0.88" />

      {/* Window Bays */}
      {isSleeper ? (
        <g>
          {[36, 77, 118, 159, 200, 241].map((wx) => (
            <rect
              key={`up-${wx}`}
              x={wx}
              y="24"
              width="36"
              height="16"
              rx="2.5"
              fill={`url(#glassGrad-${uid})`}
              stroke="#334155"
              strokeWidth="0.9"
            />
          ))}
          {[36, 77, 118, 159, 200, 241].map((wx) => (
            <rect
              key={`lo-${wx}`}
              x={wx}
              y="43"
              width="36"
              height="20"
              rx="2.5"
              fill={`url(#glassGrad-${uid})`}
              stroke="#334155"
              strokeWidth="0.9"
            />
          ))}
        </g>
      ) : (
        <g>
          {standardWindowXs.map((wx) => {
            const winY = isLowFloor ? 30 : isMiniBus ? 34 : 32;
            const winH = isLowFloor ? 40 : isMiniBus ? 29 : 32;
            const frameless = designSpec.windshieldStyle === 'raked_seamless' || isLowFloor;
            return (
              <g key={wx}>
                <rect
                  x={wx}
                  y={winY}
                  width="34"
                  height={winH}
                  rx="2.5"
                  fill={`url(#glassGrad-${uid})`}
                  stroke={frameless ? '#0f172a' : '#94a3b8'}
                  strokeWidth={frameless ? '0.8' : '1.1'}
                />
                {!frameless && (
                  <line x1={wx + 1.5} y1={winY + 11} x2={wx + 32.5} y2={winY + 11} stroke="#64748b" strokeWidth="0.8" />
                )}
                <polygon
                  points={`${wx + 4},${winY + 2} ${wx + 14},${winY + 2} ${wx + 6},${winY + winH - 2} ${wx + 2},${winY + winH - 2}`}
                  fill="#ffffff"
                  opacity="0.07"
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Passenger Door + Driver Windscreen */}
      <g>
        <rect
          x={isMiniBus ? '266' : '284'}
          y={isMiniBus ? '35' : '33'}
          width={isLowFloor ? '26' : '24'}
          height={isLowFloor ? '76' : '68'}
          rx="2"
          fill={bodyShade}
          stroke="#0f172a"
          strokeOpacity="0.65"
          strokeWidth="1"
        />
        <rect
          x={isMiniBus ? '269' : '287'}
          y={isMiniBus ? '39' : '37'}
          width={isLowFloor ? '20' : '18'}
          height={isLowFloor ? '46' : '31'}
          rx="1.5"
          fill={`url(#glassGrad-${uid})`}
        />
        <line
          x1={isMiniBus ? '278' : isLowFloor ? '297' : '296'}
          y1="37"
          x2={isMiniBus ? '278' : isLowFloor ? '297' : '296'}
          y2={isLowFloor ? '107' : '100'}
          stroke="#090d14"
          strokeWidth="1"
        />

        {/* Raked / Panoramic Windshield */}
        <path
          d={`M ${isMiniBus ? 298 : 312} ${roofY + 10} L 327 ${roofY + 10} Q 332 45 335 ${isLowFloor ? 71 : 66} L ${isMiniBus ? 298 : 312} ${isLowFloor ? 71 : 66} Z`}
          fill={`url(#glassGrad-${uid})`}
          stroke="#475569"
          strokeWidth="0.9"
        />
        <polygon points="315,33 324,33 319,64 314,64" fill="#38bdf8" opacity="0.11" />
      </g>

      {/* Low-Floor Wide Center Exit Door */}
      {isLowFloor && (
        <g>
          <rect x="158" y="31" width="32" height="79" rx="2" fill={bodyShade} stroke="#0f172a" strokeWidth="1" />
          <rect x="161" y="35" width="12" height="49" rx="1.5" fill={`url(#glassGrad-${uid})`} />
          <rect x="175" y="35" width="12" height="49" rx="1.5" fill={`url(#glassGrad-${uid})`} />
          <line x1="174" y1="35" x2="174" y2="108" stroke="#090d14" strokeWidth="1.2" />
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

      {/* Electronic Destination LED Board */}
      {!compact && (
        <g>
          <rect
            x="284"
            y={roofY + 2.5}
            width="44"
            height="6.2"
            rx="1.5"
            fill="#090d14"
            stroke="#334155"
            strokeWidth="0.6"
          />
          <text
            x="306"
            y={roofY + 7.1}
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

      {/* Luggage Bay Panel Lines */}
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

      {/* Bumpers, Lamps & Class-Specific Hardware */}
      <rect x={leftX - 3} y={sillY - 8} width="12" height="9" rx="2" fill="#1e293b" />
      <rect x="328" y={sillY - 9} width="13" height="10" rx="2" fill="#1e293b" />
      {isHillBus && (
        <>
          <rect x="339" y="95" width="5.5" height="12" rx="1.2" fill="#cbd5e1" stroke="#475569" strokeWidth="0.6" />
          <circle cx="337" cy="99" r="3.1" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />
        </>
      )}
      {designSpec.headlightStyle === 'tri_led_aero' && (
        <line x1="333" y1="86" x2="339" y2="84" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
      )}
      {designSpec.headlightStyle === 'urban_led_bar' && (
        <line x1="331" y1="85" x2="339" y2="85" stroke="#bae6fd" strokeWidth="1.5" strokeLinecap="round" />
      )}

      {/* Tail & Front Lamps */}
      <rect x={leftX} y={sillY - 21} width="4.5" height="11" rx="1" fill="#ef4444" />
      <rect x="333" y={sillY - 20} width="6" height="8" rx="1.5" fill={lampCss} />

      {/* Wheel Arches */}
      {wheelPositions.map((cx) => (
        <path
          key={`arch-${cx}`}
          d={`M ${cx - (wheelR + 3.5)} ${wheelY} A ${wheelR + 3.5} ${wheelR + 3.5} 0 0 1 ${cx + (wheelR + 3.5)} ${wheelY} Z`}
          fill="#070a10"
        />
      ))}

      {/* Wheels */}
      {wheelPositions.map(renderWheel)}

      {/* Compact Reg Tag on Lower Skirt */}
      {!compact && (
        <g>
          <rect
            x={leftX + 12}
            y={sillY - 16}
            width="58"
            height="10"
            rx="1.5"
            fill="#facc15"
            stroke="#090d14"
            strokeWidth="0.7"
          />
          <text
            x={leftX + 41}
            y={sillY - 9}
            textAnchor="middle"
            fill="#090d14"
            fontSize="6.1"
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
