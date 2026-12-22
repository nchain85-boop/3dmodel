import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { BoxGeometry, CanvasTexture, SRGBColorSpace } from 'three';
import { stopLabel } from '../content/content.ts';
import { STOP_IDS, type StopId } from '../content/schema.ts';
import { Ink } from './Ink.tsx';
import { AISLE_OUTER } from './layout.ts';
import { STOPS } from './stops.ts';
import { THEME } from './theme.ts';

const FONT = "150px 'IM Fell Double Pica', 'Noto Serif SC', Georgia, serif";
const WIDTH = 2.5;
const HEIGHT = 0.62;
/** How high each sign hangs, so that it clears the exhibit and stays in the picture. */
const HANGS_AT: Partial<Record<StopId, number>> = { 'nasmyth-steam-hammer': 6.7, 'minton-centrepiece': 4.3, 'gueyton-casket': 3.7 };
const board = new BoxGeometry(WIDTH + 0.12, HEIGHT + 0.12, 0.06);

function drawSign(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 248;
  const c = canvas.getContext('2d')!;
  c.fillStyle = THEME.paper;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = THEME.ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = FONT;
  c.fillText(text, canvas.width / 2, canvas.height / 2 + 8, canvas.width - 60);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Sign({ id }: { id: StopId }) {
  const text = stopLabel(id).short;
  const invalidate = useThree((s) => s.invalidate);
  const [texture, setTexture] = useState<CanvasTexture | null>(null);

  useEffect(() => {
    let drawn: CanvasTexture | null = null;
    let gone = false;
    // The words are drawn once their font has arrived. If it fails, the fallback font is used.
    void document.fonts
      .load(FONT, text)
      .catch(() => [])
      .then(() => {
        if (gone) return;
        drawn = drawSign(text);
        setTexture(drawn);
        invalidate();
      });
    return () => {
      gone = true;
      drawn?.dispose();
    };
  }, [text, invalidate]);

  const [x, , z] = STOPS[id].target;
  const side = Math.sign(x);
  return (
    <group position={[side * (AISLE_OUTER - 0.4), HANGS_AT[id] ?? 4.9, z]} rotation-y={(-side * Math.PI) / 2}>
      <Ink geometry={board} color={THEME.timber} />
      {texture && (
        <mesh position-z={0.04}>
          <planeGeometry args={[WIDTH, HEIGHT]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      )}
    </group>
  );
}

/** A board behind each exhibit in the aisles. The fountain stands alone in the middle of the hall. */
export function Signs() {
  return STOP_IDS.filter((id) => STOPS[id].target[0] !== 0).map((id) => <Sign key={id} id={id} />);
}
