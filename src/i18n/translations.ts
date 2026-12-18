export type Language = 'en' | 'id';

export interface Translations {
  appTitle: string;
  appSubtitle: string;
  madeBy: string;
  modes: {
    planning: string;
    auto: string;
    manual: string;
  };
  actions: {
    startAuto: string;
    stopFlight: string;
    resetDrone: string;
    autoRouteGates: string;
    clearWaypoints: string;
    removeLastWp: string;
    addWaypointHint: string;
    hideHud: string;
    showHud: string;
    showPanel: string;
    hidePanel: string;
  };
  tabs: {
    ahrs: string;
    sensors: string;
    mission: string;
  };
  ahrs: {
    armed: string;
    disarmed: string;
    modeAuto: string;
    modeGuided: string;
    modeManual: string;
    modeLand: string;
    landed: string;
    lidarLock: string;
    altHold: string;
    altitude: string;
    groundSpeed: string;
    distToWp: string;
    yaw: string;
    climbRate: string;
    lidarMin: string;
    roll: string;
    pitch: string;
    heading: string;
    battery: string;
    gatesPassed: string;
    waypoint: string;
    motors: string;
    lidarRadar: string;
    depthFeed: string;
    nearestObstacle: string;
    clear: string;
    collisionAlert: string;
  };
  mission: {
    gateCount: string;
    gateSize: string;
    gateHeightMode: string;
    gateAdaptive: string;
    cursorAltitude: string;
    constantAltManual: string;
    waypointsTitle: string;
    noWaypoints: string;
    clickArenaToAdd: string;
    heightLabel: string;
    deleteWp: string;
    cursorDragTip: string;
    autoLandFinalWp: string;
    autoLandShort: string;
    droneColor: string;
    customColor: string;
  };
  camera: {
    chase: string;
    orbit: string;
    depth: string;
    top: string;
  };
  manual: {
    controlsHint: string;
    gamepadConnected: string;
    gamepadDisconnected: string;
    virtualStick: string;
    constantAltBadge: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    appTitle: 'AeroLivox',
    appSubtitle: '3D Quadcopter LiDAR Depthcam Simulator',
    madeBy: 'Made by Bean Electronics Labs',
    modes: {
      planning: 'Plan WP',
      auto: 'Auto LiDAR',
      manual: 'Manual',
    },
    actions: {
      startAuto: 'Start Auto',
      stopFlight: 'Pause',
      resetDrone: 'Reset',
      autoRouteGates: 'Auto-Route Gates',
      clearWaypoints: 'Clear All',
      removeLastWp: '-1 WP',
      addWaypointHint: 'Click floor: +WP · Click WP sphere: Remove · Shift+Drag: Altitude',
      hideHud: 'Demo (H)',
      showHud: 'Controls (H)',
      showPanel: 'Open AHRS',
      hidePanel: 'Collapse AHRS',
    },
    tabs: {
      ahrs: 'AHRS',
      sensors: 'LiDAR',
      mission: 'Gates & WP',
    },
    ahrs: {
      armed: 'ARMED',
      disarmed: 'DISARMED',
      modeAuto: 'AUTO',
      modeGuided: 'GUIDED',
      modeManual: 'ALT_HOLD',
      modeLand: 'LAND',
      landed: 'LANDED',
      lidarLock: 'LIVOX 3D LOCK',
      altHold: 'ALT HOLD',
      altitude: 'Altitude',
      groundSpeed: 'GroundSpd',
      distToWp: 'Dist to WP',
      yaw: 'Yaw / Hdg',
      climbRate: 'Vert Spd',
      lidarMin: 'LiDAR Min',
      roll: 'Roll',
      pitch: 'Pitch',
      heading: 'Heading',
      battery: 'Battery',
      gatesPassed: 'Gates',
      waypoint: 'Waypoint',
      motors: 'Motor Outputs (PWM)',
      lidarRadar: 'Livox Mid-360 360° Scan',
      depthFeed: 'Stereo Depth Camera',
      nearestObstacle: 'Nearest Echo',
      clear: 'CLEAR',
      collisionAlert: 'OBSTACLE HIT',
    },
    mission: {
      gateCount: 'Orange Gates',
      gateSize: 'Gate Size',
      gateHeightMode: 'Altitude Mode',
      gateAdaptive: 'Gate Height',
      cursorAltitude: 'Cursor Alt',
      constantAltManual: 'Manual Constant Alt',
      waypointsTitle: 'Flight Waypoints',
      noWaypoints: 'No waypoints planned yet.',
      clickArenaToAdd: 'Click the arena floor or use Auto-Route Gates.',
      heightLabel: 'Alt',
      deleteWp: 'Remove waypoint',
      cursorDragTip: 'Drag slider or Shift+Drag on viewport to set height',
      autoLandFinalWp: 'Auto-Land at Final Waypoint',
      autoLandShort: 'Land Final WP',
      droneColor: 'Drone Color',
      customColor: 'Custom',
    },
    camera: {
      chase: 'Chase',
      orbit: 'Orbit',
      depth: 'Depth Cam',
      top: 'Top Plan',
    },
    manual: {
      controlsHint: 'WASD / Arrows: Fly · Q / E: Yaw · Constant Altitude Hold',
      gamepadConnected: 'Controller Ready',
      gamepadDisconnected: 'No Gamepad (Keyboard Active)',
      virtualStick: 'On-Screen Stick',
      constantAltBadge: 'Const Alt',
    },
  },
  id: {
    appTitle: 'AeroLivox',
    appSubtitle: '3D Quadcopter LiDAR Depthcam Simulator',
    madeBy: 'Dibuat oleh Bean Electronics Labs',
    modes: {
      planning: 'Plan WP',
      auto: 'Auto LiDAR',
      manual: 'Manual',
    },
    actions: {
      startAuto: 'Terbang Auto',
      stopFlight: 'Jeda',
      resetDrone: 'Reset',
      autoRouteGates: 'Rute Otomatis Gate',
      clearWaypoints: 'Hapus Semua',
      removeLastWp: '-1 WP',
      addWaypointHint: 'Klik lantai: +WP · Klik bola WP: Hapus · Shift+Drag: Tinggi',
      hideHud: 'Demo (H)',
      showHud: 'Kontrol (H)',
      showPanel: 'Buka AHRS',
      hidePanel: 'Tutup AHRS',
    },
    tabs: {
      ahrs: 'AHRS',
      sensors: 'LiDAR',
      mission: 'Gate & WP',
    },
    ahrs: {
      armed: 'ARMED',
      disarmed: 'DISARMED',
      modeAuto: 'AUTO',
      modeGuided: 'GUIDED',
      modeManual: 'ALT_HOLD',
      modeLand: 'LAND',
      landed: 'MENDARAT',
      lidarLock: 'LIVOX 3D AKTIF',
      altHold: 'ALT KONSTAN',
      altitude: 'Ketinggian',
      groundSpeed: 'Kec. Darat',
      distToWp: 'Jarak WP',
      yaw: 'Yaw / Arah',
      climbRate: 'Kec. Naik',
      lidarMin: 'Jarak LiDAR',
      roll: 'Roll',
      pitch: 'Pitch',
      heading: 'Heading',
      battery: 'Baterai',
      gatesPassed: 'Gate',
      waypoint: 'Waypoint',
      motors: 'Output Motor (PWM)',
      lidarRadar: 'Pindaian Livox Mid-360 360°',
      depthFeed: 'Kamera Depth Stereo',
      nearestObstacle: 'Pantulan Terdekat',
      clear: 'AMAN',
      collisionAlert: 'KENA OBSTACLE',
    },
    mission: {
      gateCount: 'Jumlah Gate Oranye',
      gateSize: 'Ukuran Gate',
      gateHeightMode: 'Mode Ketinggian',
      gateAdaptive: 'Sesuai Gate',
      cursorAltitude: 'Tinggi Kursor',
      constantAltManual: 'Tinggi Konstan Manual',
      waypointsTitle: 'Daftar Waypoint',
      noWaypoints: 'Belum ada waypoint terencana.',
      clickArenaToAdd: 'Klik lantai arena atau tekan Rute Otomatis Gate.',
      heightLabel: 'Tinggi',
      deleteWp: 'Hapus waypoint',
      cursorDragTip: 'Geser kontrol atau Shift+Drag vertikal di arena untuk atur tinggi',
      autoLandFinalWp: 'Landing Otomatis di Waypoint Akhir',
      autoLandShort: 'Land WP Akhir',
      droneColor: 'Warna Drone',
      customColor: 'Kustom',
    },
    camera: {
      chase: 'Ikuti',
      orbit: 'Orbit',
      depth: 'Kamera Depth',
      top: 'Tampak Atas',
    },
    manual: {
      controlsHint: 'WASD / Panah: Terbang · Q / E: Yaw · Ketinggian Konstan Terkunci',
      gamepadConnected: 'Controller Terhubung',
      gamepadDisconnected: 'Tanpa Gamepad (Keyboard Aktif)',
      virtualStick: 'Joystick Layar',
      constantAltBadge: 'Tinggi Konstan',
    },
  },
};
