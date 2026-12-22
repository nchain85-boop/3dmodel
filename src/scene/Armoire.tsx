import { useLoader, useThree } from '@react-three/fiber';
import { Component, type ReactNode, Suspense, useEffect, useMemo, useState } from 'react';
import {
  BufferAttribute,
  CanvasTexture,
  Color,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { armoireParts, DEVICE_COUNT } from './armoireParts.ts';
import { Ink } from './Ink.tsx';
import { THEME } from './theme.ts';

/** The same wood on every visit. */
function randomNumbers(seed: number) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** Oak drawn in fine streaks that run up the picture, with a few paler flecks. */
function drawOak() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const random = randomNumbers(1851);
  c.fillStyle = '#e9e2d8';
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 520; i++) {
    const x = random() * size;
    const sway = (random() - 0.5) * 14;
    c.strokeStyle = random() < 0.72 ? `rgba(70, 38, 14, ${0.05 + random() * 0.16})` : `rgba(255, 240, 215, ${0.08 + random() * 0.2})`;
    c.lineWidth = 0.6 + random() * 2.2;
    // Drawn again on the far side, so that the picture repeats without a seam.
    for (const shift of [0, -size, size]) {
      c.beginPath();
      c.moveTo(x + shift, 0);
      c.bezierCurveTo(x + sway + shift, size / 3, x - sway + shift, (size * 2) / 3, x + shift, size);
      c.stroke();
    }
  }
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(48, 24, 8, ${0.08 + random() * 0.18})`;
    c.fillRect(random() * size, random() * size, 1.2, 8 + random() * 30);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const LEGEND_FONT = "700 25px 'Source Serif 4', Georgia, serif";

/**
 * The three devices that the V&A record names: the monogram IC, compasses with "I keep within", and an inverted T.
 * The words are part of the object, so they are not translated. The colours are ours, because the record gives none.
 */
function drawShields() {
  const [w, h] = [256, 358];
  const canvas = document.createElement('canvas');
  canvas.width = w * DEVICE_COUNT;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const [ground, red, green, ink] = ['#eadfbe', '#8f2f24', '#5f7145', '#33200f'];
  c.fillStyle = ground;
  c.fillRect(0, 0, canvas.width, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineCap = c.lineJoin = 'round';

  const flowers = (cx: number) => {
    c.save();
    c.translate(cx, 150);
    c.globalAlpha = 0.6;
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillStyle = i % 2 ? green : red;
      c.beginPath();
      c.moveTo(0, -18);
      c.bezierCurveTo(34, -52, 22, -86, 0, -106);
      c.bezierCurveTo(-22, -86, -34, -52, 0, -18);
      c.fill();
    }
    c.restore();
  };
  const stroke = (color: string, width: number, draw: () => void) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    draw();
    c.stroke();
  };
  /** Dark first, then the colour, so that the device stands clear of the flower behind it. */
  const outlined = (color: string, width: number, draw: () => void) => {
    stroke(ground, width + 16, draw);
    stroke(ink, width + 6, draw);
    stroke(color, width, draw);
  };

  outlined(red, 20, () => c.arc(140, 150, 66, -0.75, 0.75, true));
  outlined(green, 20, () => {
    c.moveTo(118, 58);
    c.lineTo(118, 242);
    for (const y of [58, 242]) {
      c.moveTo(92, y);
      c.lineTo(144, y);
    }
  });

  flowers(w * 1.5);
  outlined('#c79a3a', 13, () => {
    for (const s of [-1, 1]) {
      c.moveTo(w * 1.5, 62);
      c.lineTo(w * 1.5 + s * 62, 236);
    }
  });
  outlined('#c79a3a', 14, () => c.arc(w * 1.5, 56, 10, 0, Math.PI * 2));
  c.font = LEGEND_FONT;
  for (const [text, y] of [['I KEEP', 172], ['WITHIN', 200]] as const) {
    c.lineWidth = 9;
    c.strokeStyle = ground;
    c.strokeText(text, w * 1.5, y);
    c.fillStyle = ink;
    c.fillText(text, w * 1.5, y);
  }

  flowers(w * 2.5);
  outlined(red, 22, () => {
    c.moveTo(w * 2.5, 58);
    c.lineTo(w * 2.5, 232);
    c.moveTo(w * 2.5 - 62, 232);
    c.lineTo(w * 2.5 + 62, 232);
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A soft room for the brass to reflect. Without one, metal looks flat. */
function useReflections() {
  const { gl, invalidate } = useThree();
  const [reflections, setReflections] = useState<Texture | null>(null);
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    room.dispose();
    generator.dispose();
    setReflections(target.texture);
    invalidate();
    return () => target.dispose();
  }, [gl, invalidate]);
  return reflections;
}

interface Reflected {
  reflections: Texture | null;
}

/** Drawn from code, so it is there at once. The carved model takes its place when it has loaded. */
function DrawnArmoire({ reflections }: Reflected) {
  const { oak, carving, brass, lining } = armoireParts();
  const wood = useMemo(drawOak, []);
  useEffect(() => () => wood.dispose(), [wood]);
  return (
    <>
      <Ink geometry={oak} color={THEME.oak} angle={62} inkOpacity={0.45} finish={{ map: wood, bumpMap: wood, bumpScale: 1, vertexColors: true, roughness: 0.62 }} />
      <Ink geometry={carving} color={THEME.carving} angle={180} finish={{ vertexColors: true, roughness: 0.55, side: DoubleSide }} />
      <Ink
        geometry={brass}
        color={THEME.brass}
        angle={180}
        finish={{ vertexColors: true, metalness: 0.8, roughness: 0.34, envMap: reflections, envMapIntensity: 0.95, side: DoubleSide }}
      />
      <Ink geometry={lining} color={THEME.lining} angle={180} finish={{ vertexColors: true, roughness: 1 }} />
    </>
  );
}

const FOLDER = './models/armoire/';

/** The finely carved model that scripts/armoire makes in Blender. Its shading is baked in. */
function CarvedArmoire({ reflections }: Reflected) {
  const { scene } = useLoader(GLTFLoader, `${FOLDER}armoire.glb`, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const [grain, relief, shade] = useLoader(TextureLoader, ['oak.webp', 'oak-normal.webp', 'shade.webp'].map((f) => FOLDER + f)) as [Texture, Texture, Texture];
  const { gl, invalidate } = useThree();

  useEffect(() => {
    for (const t of [grain, relief]) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 8;
    }
    grain.colorSpace = SRGBColorSpace;
    shade.flipY = false;
    for (const t of [grain, relief, shade]) t.needsUpdate = true;
    // The oak has two sets of coordinates: the first for the grain, the second for the shading.
    const shadeOn = (channel: number) => {
      const t = shade.clone();
      t.channel = channel;
      return t;
    };
    const polish = { envMap: reflections, envMapIntensity: 0.5, roughness: 0.5 };
    const [oakShade, liningShade] = [shadeOn(1), shadeOn(0)];
    const materials: Record<string, MeshStandardMaterial> = {
      oak: new MeshStandardMaterial({ ...polish, map: grain, normalMap: relief, aoMap: oakShade, color: '#e6d8c4' }),
      carving: new MeshStandardMaterial({ ...polish, map: grain, normalMap: relief, normalScale: new Vector2(0.5, 0.5), vertexColors: true, color: new Color(1.4, 1.27, 1.1) }),
      brass: new MeshStandardMaterial({ vertexColors: true, color: THEME.brass, metalness: 0.9, roughness: 0.28, envMap: reflections, envMapIntensity: 1.1 }),
      lining: new MeshStandardMaterial({ color: THEME.lining, roughness: 1, aoMap: liningShade }),
    };
    scene.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const name = part.name in materials ? part.name : part.parent!.name;
      part.material = materials[name]!;
      part.castShadow = part.receiveShadow = true;
      if (name === 'carving' && !part.geometry.attributes.uv) part.geometry.setAttribute('uv', grainFromFront(part));
    });
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      for (const m of Object.values(materials)) m.dispose();
      oakShade.dispose();
      liningShade.dispose();
    };
  }, [scene, grain, relief, shade, reflections, gl, invalidate]);

  return <primitive object={scene} />;
}

/** Lets the grain run up through the carving, as if it were cut from the boards behind it. */
function grainFromFront(part: Mesh) {
  part.updateWorldMatrix(true, false);
  const at = part.geometry.attributes.position!;
  const { x: sx, y: sy } = part.scale;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) uv.set([(at.getX(i) * sx + part.position.x) * 2, at.getY(i) * sy + part.position.y], i * 2);
  return new BufferAttribute(uv, 2);
}

/** If the carved model cannot be fetched, the drawn one stays. */
class KeepDrawn extends Component<{ drawn: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.drawn : this.props.children;
  }
}

/** A detailed model keeps its own colours. Its plinth shows that it is selected. */
export function Armoire({ selected }: { selected: boolean }) {
  // The carved model is fetched on the first visit, so that the hall itself opens quickly.
  const [visited, setVisited] = useState(selected);
  if (selected && !visited) setVisited(true);
  const reflections = useReflections();
  const drawn = <DrawnArmoire reflections={reflections} />;
  const shields = useMemo(drawShields, []);
  useEffect(() => () => shields.dispose(), [shields]);
  return (
    <>
      {visited ? (
        <KeepDrawn drawn={drawn}>
          <Suspense fallback={drawn}>
            <CarvedArmoire reflections={reflections} />
          </Suspense>
        </KeepDrawn>
      ) : (
        drawn
      )}
      <Ink geometry={armoireParts().shield} color="#ffffff" finish={{ map: shields }} />
    </>
  );
}
