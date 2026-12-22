/**
 * 100% original pixel-art SVG assets for CraftDock.
 * No copyrighted Minecraft textures or logos.
 */

export function CraftDockVoxelLogo({ size = 19 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {/* Filled 3D isometric voxel server cube */}
      <polygon points="12,2.2 20.6,7 12,11.8 3.4,7" fill="#FF9A62" />
      <polygon points="3.4,7 12,11.8 12,21.4 3.4,16.6" fill="#C94A16" />
      <polygon points="12,11.8 20.6,7 20.6,16.6 12,21.4" fill="#FF6B2B" />
      {/* Subtle top highlight diamond */}
      <polygon points="12,4.8 16.4,7.2 12,9.6 7.6,7.2" fill="#FFE8D6" opacity="0.28" />
      {/* Crisp dock notch + live LED on right face */}
      <rect x="13.9" y="13.4" width="2.1" height="2.1" fill="#080A0D" />
      <rect x="16.8" y="11.9" width="1.8" height="1.8" fill="#22C55E" />
    </svg>
  )
}

/**
 * Logical Midnight Voxel Server Cluster scene:
 * A stepped voxel island hosting a glowing main Server Rack Core connected via
 * dotted pixel data beams to a Proxy node (left) and Backend/Plugin node (right),
 * set against a calm night sky with a pixel crescent moon and blocky horizon ridge.
 */
export function NightSkyBannerArt() {
  return (
    <svg
      viewBox="0 0 580 220"
      className="w-full h-full object-cover select-none pointer-events-none"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FF6B2B" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#2E3F99" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0A0D12" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="skyBottomFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0A0D12" stopOpacity="0" />
          <stop offset="100%" stopColor="#0A0D12" stopOpacity="1" />
        </linearGradient>
      </defs>

      {/* Ambient glow behind the server cluster */}
      <ellipse cx="330" cy="122" rx="185" ry="96" fill="url(#coreGlow)" />

      {/* Distant twinkle stars */}
      <g fill="#E2E8F0">
        <rect x="38" y="24" width="2" height="2" opacity="0.5" />
        <rect x="96" y="48" width="2" height="2" opacity="0.4" />
        <rect x="156" y="18" width="3" height="3" opacity="0.65" />
        <rect x="220" y="34" width="2" height="2" opacity="0.45" />
        <rect x="278" y="14" width="2" height="2" opacity="0.55" />
        <rect x="366" y="26" width="3" height="3" opacity="0.5" />
        <rect x="434" y="18" width="2" height="2" opacity="0.65" />
        <rect x="526" y="40" width="3" height="3" opacity="0.7" />
        <rect x="548" y="88" width="2" height="2" opacity="0.4" />
        <rect x="122" y="104" width="2" height="2" opacity="0.35" />
      </g>

      {/* 4-point pixel sparkles */}
      <g fill="#FFF3C4" opacity="0.85">
        <rect x="192" y="28" width="2" height="10" />
        <rect x="188" y="32" width="10" height="2" />
        <rect x="412" y="36" width="2" height="8" />
        <rect x="409" y="39" width="8" height="2" />
      </g>

      {/* Clean pixel crescent moon */}
      <g transform="translate(466, 30)">
        <rect x="14" y="0" width="16" height="5" fill="#FFF3C4" />
        <rect x="7" y="5" width="12" height="5" fill="#FFF3C4" />
        <rect x="2" y="10" width="10" height="8" fill="#FFF3C4" />
        <rect x="0" y="18" width="9" height="14" fill="#FFF3C4" />
        <rect x="3" y="32" width="12" height="8" fill="#FFF3C4" />
        <rect x="9" y="40" width="22" height="6" fill="#FFF3C4" />
        <rect x="31" y="36" width="9" height="6" fill="#FFF3C4" />
        <rect x="36" y="29" width="6" height="7" fill="#FFF3C4" />
      </g>

      {/* Blocky voxel mountain / ridge horizon (bottom) */}
      <g fill="#0D121D">
        <rect x="0" y="184" width="580" height="36" />
        <rect x="18" y="172" width="56" height="16" />
        <rect x="36" y="162" width="24" height="12" />
        <rect x="110" y="174" width="70" height="12" />
        <rect x="196" y="168" width="84" height="18" />
        <rect x="394" y="170" width="64" height="16" />
        <rect x="424" y="156" width="32" height="16" />
        <rect x="478" y="166" width="82" height="20" />
        <rect x="510" y="152" width="38" height="16" />
      </g>

      {/* Subtle distant glowing outpost lanterns on ridge */}
      <g fill="#FF9A62" opacity="0.8">
        <rect x="46" y="168" width="3" height="3" />
        <rect x="438" y="162" width="3" height="3" />
        <rect x="528" y="158" width="3" height="3" />
      </g>

      {/* Dotted pixel packet streams connecting Proxy -> Core -> Backend */}
      <g fill="#38BDF8">
        <rect x="220" y="114" width="6" height="3" opacity="0.85" />
        <rect x="232" y="110" width="6" height="3" opacity="0.95" />
        <rect x="244" y="106" width="6" height="3" opacity="0.7" />
        <rect x="256" y="102" width="6" height="3" opacity="0.95" />
        <rect x="268" y="98" width="6" height="3" opacity="0.8" />
      </g>
      <g fill="#FF6B2B">
        <rect x="380" y="98" width="6" height="3" opacity="0.85" />
        <rect x="392" y="102" width="6" height="3" opacity="0.95" />
        <rect x="404" y="106" width="6" height="3" opacity="0.7" />
        <rect x="416" y="110" width="6" height="3" opacity="0.95" />
        <rect x="428" y="114" width="6" height="3" opacity="0.8" />
      </g>

      {/* LEFT NODE: Proxy Voxel Cube (Blue LED) */}
      <g transform="translate(158, 98)">
        {/* Small voxel pedestal */}
        <polygon points="4,46 30,36 56,46 30,56" fill="#1E293B" />
        <polygon points="4,46 30,56 30,66 4,56" fill="#0F172A" />
        <polygon points="30,56 56,46 56,56 30,66" fill="#172033" />
        {/* Proxy node cube */}
        <rect x="14" y="8" width="32" height="34" fill="#151C28" />
        <rect x="14" y="8" width="32" height="5" fill="#2A364B" />
        <rect x="14" y="8" width="2" height="34" fill="#222C3E" />
        <rect x="44" y="8" width="2" height="34" fill="#0D111A" />
        {/* Front status bars */}
        <rect x="20" y="18" width="14" height="3" fill="#38BDF8" />
        <rect x="36" y="18" width="4" height="3" fill="#22C55E" />
        <rect x="20" y="25" width="10" height="3" fill="#334155" />
        <rect x="36" y="25" width="4" height="3" fill="#38BDF8" />
        <rect x="20" y="32" width="16" height="3" fill="#1E293B" />
      </g>

      {/* RIGHT NODE: Backend / Plugin Node (Orange LED) */}
      <g transform="translate(432, 98)">
        {/* Small voxel pedestal */}
        <polygon points="4,46 30,36 56,46 30,56" fill="#1E293B" />
        <polygon points="4,46 30,56 30,66 4,56" fill="#0F172A" />
        <polygon points="30,56 56,46 56,56 30,66" fill="#172033" />
        {/* Backend node cube */}
        <rect x="14" y="8" width="32" height="34" fill="#151C28" />
        <rect x="14" y="8" width="32" height="5" fill="#2A364B" />
        <rect x="14" y="8" width="2" height="34" fill="#222C3E" />
        <rect x="44" y="8" width="2" height="34" fill="#0D111A" />
        {/* Front status bars */}
        <rect x="20" y="18" width="14" height="3" fill="#FF6B2B" />
        <rect x="36" y="18" width="4" height="3" fill="#22C55E" />
        <rect x="20" y="25" width="12" height="3" fill="#FF9A62" />
        <rect x="36" y="25" width="4" height="3" fill="#FFF3C4" />
        <rect x="20" y="32" width="16" height="3" fill="#1E293B" />
      </g>

      {/* CENTERPIECE: Stepped Voxel Base + Main CraftDock Server Rack Core */}
      <g transform="translate(268, 44)">
        {/* Floating voxel base island (obsidian + slate stone layers) */}
        <polygon points="6,96 62,74 118,96 62,118" fill="#2A3548" />
        <polygon points="6,96 62,118 62,136 6,114" fill="#161D2B" />
        <polygon points="62,118 118,96 118,114 62,136" fill="#1F293A" />
        {/* Lower stone bevel */}
        <polygon points="22,120 62,136 102,120 102,130 62,146 22,130" fill="#101521" />
        {/* Subtle orange circuit accent on island edge */}
        <rect x="40" y="114" width="10" height="3" fill="#FF6B2B" />
        <rect x="74" y="114" width="12" height="3" fill="#FF9A62" />

        {/* Main Server Rack Chassis */}
        <rect x="24" y="10" width="76" height="86" fill="#141A26" />
        <rect x="24" y="10" width="76" height="8" fill="#283347" />
        <rect x="24" y="10" width="4" height="86" fill="#1F2838" />
        <rect x="96" y="10" width="4" height="86" fill="#0B0F17" />
        <rect x="28" y="18" width="68" height="2" fill="#FF6B2B" />

        {/* Rack Blade 1 */}
        <rect x="32" y="26" width="60" height="14" fill="#0D111A" />
        <rect x="36" y="31" width="28" height="4" fill="#FF6B2B" />
        <rect x="68" y="31" width="8" height="4" fill="#FF9A62" />
        <rect x="82" y="31" width="5" height="4" fill="#22C55E" />

        {/* Rack Blade 2 */}
        <rect x="32" y="45" width="60" height="14" fill="#0D111A" />
        <rect x="36" y="50" width="20" height="4" fill="#38BDF8" />
        <rect x="60" y="50" width="14" height="4" fill="#2A364B" />
        <rect x="82" y="50" width="5" height="4" fill="#22C55E" />

        {/* Rack Blade 3 */}
        <rect x="32" y="64" width="60" height="14" fill="#0D111A" />
        <rect x="36" y="69" width="32" height="4" fill="#FF6B2B" />
        <rect x="72" y="69" width="5" height="4" fill="#FFF3C4" />
        <rect x="82" y="69" width="5" height="4" fill="#22C55E" />

        {/* Bottom vent strip */}
        <rect x="36" y="84" width="6" height="4" fill="#1F2937" />
        <rect x="46" y="84" width="6" height="4" fill="#1F2937" />
        <rect x="56" y="84" width="6" height="4" fill="#1F2937" />
        <rect x="66" y="84" width="6" height="4" fill="#1F2937" />
        <rect x="76" y="84" width="12" height="4" fill="#FF6B2B" opacity="0.65" />

        {/* Roof beacon antenna */}
        <rect x="60" y="0" width="4" height="10" fill="#475569" />
        <rect x="58" y="-2" width="8" height="4" fill="#FF6B2B" />
      </g>

      {/* Smooth fade at bottom edge */}
      <rect x="0" y="182" width="580" height="38" fill="url(#skyBottomFade)" />
    </svg>
  )
}

export type PixelIconKind = 'server' | 'folder' | 'network' | 'remote' | 'flame' | 'code' | 'alt'

export function PixelIcon({ kind, size = 28 }: { kind: PixelIconKind; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {kind === 'server' && (
        <>
          <rect x="2" y="2" width="12" height="4" fill="#FF6B2B" />
          <rect x="3" y="3" width="4" height="2" fill="#FFB088" />
          <rect x="11" y="3" width="2" height="2" fill="#22C55E" />
          <rect x="2" y="7" width="12" height="4" fill="#E0561B" />
          <rect x="3" y="8" width="4" height="2" fill="#FF8C5A" />
          <rect x="11" y="8" width="2" height="2" fill="#FFF3C4" />
          <rect x="2" y="12" width="12" height="2" fill="#9E3B10" />
        </>
      )}
      {kind === 'folder' && (
        <>
          <rect x="1" y="3" width="6" height="2" fill="#FF8C5A" />
          <rect x="1" y="5" width="14" height="9" fill="#FF6B2B" />
          <rect x="2" y="6" width="12" height="2" fill="#FFB088" />
          <rect x="2" y="12" width="12" height="2" fill="#B84312" />
        </>
      )}
      {kind === 'network' && (
        <>
          <rect x="6" y="1" width="4" height="4" fill="#FF8C5A" />
          <rect x="7" y="5" width="2" height="3" fill="#FF6B2B" />
          <rect x="3" y="7" width="10" height="2" fill="#FF6B2B" />
          <rect x="1" y="9" width="4" height="5" fill="#FF6B2B" />
          <rect x="6" y="9" width="4" height="5" fill="#E0561B" />
          <rect x="11" y="9" width="4" height="5" fill="#FF6B2B" />
          <rect x="2" y="10" width="2" height="2" fill="#FFE8D6" />
          <rect x="12" y="10" width="2" height="2" fill="#FFE8D6" />
        </>
      )}
      {kind === 'remote' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#FF8C5A" />
          <rect x="3" y="3" width="10" height="2" fill="#FF6B2B" />
          <rect x="2" y="5" width="12" height="6" fill="#FF6B2B" />
          <rect x="6" y="5" width="4" height="6" fill="#FFB088" />
          <rect x="3" y="11" width="10" height="2" fill="#E0561B" />
          <rect x="5" y="13" width="6" height="2" fill="#B84312" />
        </>
      )}
      {kind === 'flame' && (
        <>
          <rect x="7" y="1" width="2" height="3" fill="#FFF3C4" />
          <rect x="5" y="4" width="6" height="3" fill="#FF9A62" />
          <rect x="3" y="7" width="10" height="5" fill="#FF6B2B" />
          <rect x="5" y="12" width="6" height="3" fill="#E0561B" />
          <rect x="6" y="8" width="4" height="4" fill="#FFF3C4" />
        </>
      )}
      {kind === 'code' && (
        <>
          <rect x="4" y="4" width="2" height="2" fill="#FF8C5A" />
          <rect x="2" y="6" width="2" height="4" fill="#FF6B2B" />
          <rect x="4" y="10" width="2" height="2" fill="#FF8C5A" />
          <rect x="7" y="3" width="2" height="10" fill="#FFF3C4" />
          <rect x="10" y="4" width="2" height="2" fill="#FF8C5A" />
          <rect x="12" y="6" width="2" height="4" fill="#FF6B2B" />
          <rect x="10" y="10" width="2" height="2" fill="#FF8C5A" />
        </>
      )}
      {kind === 'alt' && (
        <>
          <rect x="3" y="2" width="10" height="10" fill="#FF6B2B" />
          <rect x="3" y="2" width="10" height="3" fill="#475569" />
          <rect x="5" y="6" width="2" height="2" fill="#0A0D12" />
          <rect x="9" y="6" width="2" height="2" fill="#0A0D12" />
          <rect x="6" y="9" width="4" height="1" fill="#FFB088" />
          <rect x="4" y="12" width="8" height="3" fill="#E0561B" />
        </>
      )}
    </svg>
  )
}
