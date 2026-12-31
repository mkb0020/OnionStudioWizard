// ONION STUDIO WIZARD - TOOL REGISTRY
// ONE ENTRY PER RAIL BUTTON. src: null = NOT WIRED YET (BUTTON SHOWS DIMMED).
// status: SELECTOR OF A FOOTER INSIDE THE TOOL THAT THE SHELL MIRRORS INTO ITS OWN STATUS BAR (OPTIONAL).
// src IS RELATIVE TO src/ (THE FOLDER TAURI SERVES), SO ADDING A TOOL = DROP THE HTML IN src/tools/ AND SET src HERE.

export const TOOLS = [
  { id: 'character', group: 'CHAR', label: 'Builder', title: 'Character Builder',  icon: 'user',  src: 'tools/characterBuilder.html' },
  { id: 'draw',      group: 'DRAW',      label: 'Draw',    title: 'Drawing Tool',       icon: 'pen',   src: 'tools/drawingTool.html', status: '#status' },
  { id: 'rig',       group: 'RIG',       label: 'Rig Lab', title: 'Rig Lab',            icon: 'bones', src: 'tools/animatedRig.html' },
  { id: 'critterRig', group: 'RIG',     label: 'Critter', title: 'Critter Rig (four legs)', icon: 'quad', src: 'tools/critterRig.html' },
  { id: 'puppetRig', group: 'RIG',      label: 'Puppet',  title: 'Puppet Rig (live code puppets: the Spindler)', icon: 'puppet', src: 'tools/puppetRig.html' },
  { id: 'poseRig',   group: 'RIG',       label: 'Pose',    title: 'Pose Rig (3D wooden mannequin)', icon: 'mannequin', src: 'tools/poseRig.html' },
  { id: 'staticRig', group: 'RIG',       label: 'Static',  title: 'Static Rig',         icon: 'pose',  src: null },
  { id: 'vectors',   group: 'FX',        label: 'Spells',  title: 'Vector Spell Lab',   icon: 'spark', src: null },
  { id: 'cape',      group: 'FX',        label: 'Cape',    title: 'Cape Lab',           icon: 'cape',  src: 'tools/capeLab.html' },
  { id: 'swarm',     group: 'FX',        label: 'Swarm',   title: 'Swarm Lab (fly swarms: Swarm)', icon: 'swarm', src: 'tools/swarmLab.html' },
  { id: 'tiles',     group: 'WORLD',     label: 'Tiles',   title: 'Tile Lab',           icon: 'grid',  src: 'tools/tileLab.html', status: '#status' },
  { id: 'room',      group: 'WORLD',     label: 'Room',    title: 'Room Lab (big block test room)', icon: 'bricks', src: 'tools/roomLab.html' },
  { id: 'worldMap',  group: 'WORLD',     label: 'Map',     title: 'World Map (rooms layout + gridded PNG export)', icon: 'map', src: 'tools/worldMap.html', status: '#status' },
  { id: 'shaft',     group: 'WORLD',     label: 'Shaft',   title: 'Shaft Lab',          icon: 'shaft', src: 'tools/shaftLab.html' },
  { id: 'glitch',    group: 'WORLD',     label: 'Glitch',  title: 'Glitch Lab (surreal rooms + datamosh)', icon: 'glitch', src: 'tools/glitchLab.html' },
  { id: 'dj',        group: 'AUDIO',     label: 'DJ',      title: 'DJ Booth (music mixer)', icon: 'disc', src: 'tools/djBooth.html' },
  { id: 'play',      group: 'PLAY',      label: 'Play',    title: 'Sprite Playground',  icon: 'play',  src: 'tools/play.html' },
];

// 24x24 STROKE ICONS (INNER SVG MARKUP ONLY; STYLED BY .rail-btn svg IN shell.css)
export const ICONS = {
  user:  '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  pen:   '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z"/><path d="M14 7l3 3"/>',
  bones: '<circle cx="12" cy="4.5" r="2"/><path d="M12 6.5v7M12 9l-5 3M12 9l5 3M12 13.5l-4 6.5M12 13.5l4 6.5"/>',
  quad:  '<circle cx="19.5" cy="7.5" r="2"/><path d="M17.5 8.5L5 10M8 10l-2 4.5 1.5 4.5M8 10l1 4-1 5M15.5 9l1.5 5-1 5M15.5 9l-1 5 1.5 5M5 10L3 7.5"/>',
  puppet: '<path d="M5 3h14M12 3v4M8 3v8M16 3v8"/><circle cx="12" cy="9" r="2"/><path d="M12 11v5M8 11l4 2 4-2M12 16l-3 5M12 16l3 5"/>',
  pose:  '<circle cx="12" cy="4.5" r="2"/><path d="M12 6.5V14M7 10h10M12 14l-3 6M12 14l3 6"/>',
  mannequin: '<circle cx="12" cy="4" r="2.2"/><circle cx="12" cy="14" r="1.6"/><path d="M9 8h6l-1.2 4.2h-3.6zM8.4 8.4L4.5 11l-1 4M15.6 8.4L19.5 6l1-3.5M10.8 15.4L8.5 21M13.2 15.4l3 2.6-1 3.5"/>',
  spark: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  cape:  '<path d="M7 4h10l2 15c-2 1.5-4.5 1.5-7 0-2.5 1.5-5 1.5-7 0z"/><path d="M9 4c0 2 1.3 3 3 3s3-1 3-3"/>',
  swarm: '<circle cx="12" cy="13" r="2.2"/><path d="M10.4 11.4L7 8.5M13.6 11.4L17 8.5"/><circle cx="4.5" cy="17" r=".9"/><circle cx="19.5" cy="17.5" r=".9"/><circle cx="7" cy="4" r=".9"/><circle cx="16" cy="20.5" r=".9"/><circle cx="20" cy="5" r=".9"/>',
  grid:  '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 12h16M12 4v16"/>',
  bricks: '<path d="M3 5h18v14H3zM3 12h18M10 5v7M15 12v7"/>',
  shaft: '<ellipse cx="12" cy="5.5" rx="6" ry="2.5"/><path d="M6 5.5v13c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-13"/><path d="M6 10.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5M6 15.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>',
  glitch: '<path d="M3 5h12v4H3zM8 9h13v5H8zM4 14h11v5H4z"/><path d="M18 6h3M2 11.5h3M18 17h3"/>',
  map:   '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  play:  '<path d="M7 4l13 8-13 8z"/>',
  disc:  '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3a9 9 0 016.4 2.6M17.5 12a5.5 5.5 0 00-1.6-3.9"/>',
  sweep:   '<path d="M14.5 3.5l-5 9"/><path d="M6.5 11.5l6 3.5-1.6 5.5c-3-.3-6.2-2.2-7.4-4.6z"/><path d="M17 15.5h3M18 19h3M16 12h2.5"/>',
  library: '<path d="M12 3l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 17l8 4 8-4"/>',
};
