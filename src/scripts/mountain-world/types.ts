import type * as THREE from 'three';

export interface Collider {
  x: number; z: number; halfX: number; halfZ: number;
  window?: {
    axis: 'x' | 'z';
    from: number; to: number;
    sillTop: number;
    seat?: Collider;
  };
}
export interface WalkArea { x: number; z: number; halfX: number; halfZ: number; shape?: 'ellipse'; }
export interface Overhead { x: number; z: number; halfX: number; halfZ: number; bottom: number; }
export type InteractionKind = 'books' | 'projects' | 'about' | 'lantern' | 'bench' | 'instrument' | 'print';
export interface Interaction {
  id: string;
  kind: InteractionKind;
  position: THREE.Vector3;
  approach: THREE.Vector3;
  radius: number;
  label: string;
  labelEn: string;
  meshes: THREE.Object3D[];
  activate?: () => void;
  sitPosition?: THREE.Vector3;
  sitYaw?: number;
  sitPitch?: number;
}
export interface Environment {
  outline: number[][];
  root: THREE.Group;
  colliders: Collider[];
  overheads: Overhead[];
  walkAreas: WalkArea[];
  roofOccluders: THREE.Object3D[];
  assetsReady: Promise<void>;
  disturbWater: (x: number, z: number, strength: number) => void;
  update: (time: number, delta: number, indoor: boolean, reducedMotion: boolean, eye: THREE.Vector3) => void;
  dispose: () => void;
}
export interface Furnishings {
  root: THREE.Group;
  colliders: Collider[];
  interactions: Interaction[];
  /** Local decorative image loading; the scene is usable immediately with a canvas fallback. */
  assetsReady: Promise<void>;
  update: (time: number, delta: number, selectedId: string | null) => void;
  dispose: () => void;
}
export interface WorldConfig {
  handsetPrints?: Record<string,string>;
  gardenPrints?: Record<string,number>;
  prints?:import('./print-cabinet').TravelPrint[];
  isEn: boolean;
  prefix: string;
  base: string;
}
export interface WorldUI {
  setWaymarksVisible: (visible: boolean) => void;
  updateWaymarks: (camera: THREE.PerspectiveCamera, items: Interaction[], aimed?: string, beyondCourt?: boolean) => void;
  useCentredWaymark: () => void;
  setSound: (enabled: boolean) => void;
  setReady: () => void;
  setFailed: (reason: string) => void;
  setLocation: (name: string, nameEn: string) => void;
  setInteraction: (interaction: Pick<Interaction, 'id' | 'label' | 'labelEn'> | null, screen?: { x: number; y: number }) => void;
  showToast: (text: string, kind?: 'message' | 'achievement' | 'arrival') => void;
  openContent: (kind: InteractionKind, catalogue?: boolean) => void;
  openPost: (id: string) => void;
  showSlides: (focus:string)=>void;
  openCabinet: import('./piano-case').OpenCabinet;
  playCabinetFilm: (filmId: string) => void;
  upright?:import('./roll-desk').UprightRoll;
  isOpen: () => boolean;
  isMapOpen: () => boolean;
  toggleMap: () => void;
  dispose: () => void;
}
