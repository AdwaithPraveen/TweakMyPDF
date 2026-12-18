import React, { useEffect, useRef } from 'react';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface FloatingSheet {
  center: Vec3;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  w: number;
  h: number;
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cy = Math.cos(rx);
  const sy = Math.sin(rx);
  const y1 = p.y * cy - p.z * sy;
  const z1 = p.y * sy + p.z * cy;

  const cx = Math.cos(ry);
  const sx = Math.sin(ry);
  const x2 = p.x * cx + z1 * sx;
  const z2 = -p.x * sx + z1 * cx;

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x3 = x2 * cz - y1 * sz;
  const y3 = x2 * sz + y1 * cz;

  return { x: x3, y: y3, z: z2 };
}

function createIcosahedron(): { vertices: Vec3[]; edges: [number, number][] } {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw: [number, number, number][] = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const vertices = raw.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return { x: (x / len) * 235, y: (y / len) * 235, z: (z / len) * 235 };
  });

  const edges: [number, number][] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = Math.hypot(
        vertices[i].x - vertices[j].x,
        vertices[i].y - vertices[j].y,
        vertices[i].z - vertices[j].z
      );
      if (d < 260) edges.push([i, j]);
    }
  }
  return { vertices, edges };
}

export const Interactive3DBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ico = createIcosahedron();

    const sheets: FloatingSheet[] = [
      { center: { x: -350, y: -140, z: 80 }, rx: 0.4, ry: 0.6, rz: 0.12, vrx: 0.0018, vry: 0.0024, w: 66, h: 88 },
      { center: { x: 365, y: -115, z: 40 }, rx: -0.3, ry: -0.5, rz: -0.15, vrx: -0.0016, vry: 0.002, w: 72, h: 96 },
      { center: { x: -295, y: 175, z: -60 }, rx: 0.25, ry: -0.4, rz: 0.2, vrx: 0.0015, vry: -0.0018, w: 60, h: 80 },
      { center: { x: 325, y: 175, z: 110 }, rx: -0.45, ry: 0.35, rz: -0.1, vrx: 0.0018, vry: 0.0016, w: 64, h: 86 },
    ];

    const particles: Vec3[] = Array.from({ length: 34 }, (_, idx) => {
      const angle = (idx / 34) * Math.PI * 2;
      const radius = 210 + (idx % 5) * 85;
      return {
        x: Math.cos(angle) * radius * 1.35,
        y: Math.sin(angle * 1.7) * 250,
        z: Math.sin(angle) * radius,
      };
    });

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let autoAngle = 0;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const project = (p: Vec3, fov = 780): { sx: number; sy: number; scale: number; z: number } => {
      const zDepth = fov + p.z + 230;
      const scale = fov / Math.max(120, zDepth);
      return {
        sx: width / 2 + p.x * scale,
        sy: height / 2 + p.y * scale,
        scale,
        z: p.z,
      };
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      smoothX += (pointerX - smoothX) * 0.05;
      smoothY += (pointerY - smoothY) * 0.05;

      if (!prefersReducedMotion) {
        autoAngle += 0.0022;
      }

      const camRx = smoothY * 0.36 + Math.sin(autoAngle * 0.7) * 0.1;
      const camRy = smoothX * 0.45 + autoAngle;
      const camRz = smoothX * 0.07;

      // Very subtle monochrome radial spotlight following pointer
      const glow = ctx.createRadialGradient(
        width / 2 + smoothX * 50,
        height * 0.35 + smoothY * 35,
        10,
        width / 2,
        height * 0.4,
        Math.max(width, height) * 0.52
      );
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.045)');
      glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.012)');
      glow.addColorStop(1, 'rgba(5, 5, 5, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // 1. Minimalist 3D icosahedron wireframe in crisp monochrome
      const transformedVerts = ico.vertices.map((v) =>
        rotatePoint(v, camRx, camRy, camRz)
      );
      const projectedVerts = transformedVerts.map((v) => project(v));

      for (const [a, b] of ico.edges) {
        const pa = projectedVerts[a];
        const pb = projectedVerts[b];
        const avgZ = (pa.z + pb.z) / 2;
        const alpha = Math.max(0.035, Math.min(0.16, 0.1 - avgZ / 1600));
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.stroke();
      }

      for (const pv of projectedVerts) {
        const alpha = Math.max(0.08, Math.min(0.32, 0.22 - pv.z / 1000));
        ctx.fillStyle = `rgba(244, 244, 245, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pv.sx, pv.sy, 1.8 * pv.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Orbiting 3D wireframe document sheets
      for (const sheet of sheets) {
        if (!prefersReducedMotion) {
          sheet.rx += sheet.vrx;
          sheet.ry += sheet.vry;
        }
        const hw = sheet.w / 2;
        const hh = sheet.h / 2;
        const localCorners: Vec3[] = [
          { x: -hw, y: -hh, z: 0 },
          { x: hw, y: -hh, z: 0 },
          { x: hw, y: hh, z: 0 },
          { x: -hw, y: hh, z: 0 },
          { x: -hw * 0.6, y: -hh * 0.45, z: 0 },
          { x: hw * 0.6, y: -hh * 0.45, z: 0 },
          { x: -hw * 0.6, y: -hh * 0.1, z: 0 },
          { x: hw * 0.45, y: -hh * 0.1, z: 0 },
          { x: -hw * 0.6, y: hh * 0.22, z: 0 },
          { x: hw * 0.55, y: hh * 0.22, z: 0 },
        ];

        const centerWorld = rotatePoint(sheet.center, smoothY * 0.2, smoothX * 0.24, 0);
        const worldPts = localCorners.map((lc) => {
          const r = rotatePoint(lc, sheet.rx, sheet.ry, sheet.rz);
          return project({
            x: r.x + centerWorld.x,
            y: r.y + centerWorld.y,
            z: r.z + centerWorld.z,
          });
        });

        const alpha = Math.max(0.05, Math.min(0.18, 0.13 - centerWorld.z / 1300));
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.16).toFixed(3)})`;
        ctx.strokeStyle = `rgba(228, 228, 231, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(worldPts[0].sx, worldPts[0].sy);
        ctx.lineTo(worldPts[1].sx, worldPts[1].sy);
        ctx.lineTo(worldPts[2].sx, worldPts[2].sy);
        ctx.lineTo(worldPts[3].sx, worldPts[3].sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = `rgba(212, 212, 216, ${(alpha * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(worldPts[4].sx, worldPts[4].sy);
        ctx.lineTo(worldPts[5].sx, worldPts[5].sy);
        ctx.moveTo(worldPts[6].sx, worldPts[6].sy);
        ctx.lineTo(worldPts[7].sx, worldPts[7].sy);
        ctx.moveTo(worldPts[8].sx, worldPts[8].sy);
        ctx.lineTo(worldPts[9].sx, worldPts[9].sy);
        ctx.stroke();
      }

      // 3. Ambient depth particles
      for (const pt of particles) {
        const rotated = rotatePoint(pt, camRx * 0.45, camRy * 0.6, 0);
        const p = project(rotated);
        const alpha = Math.max(0.06, Math.min(0.32, 0.2 - p.z / 1000));
        ctx.fillStyle = `rgba(161, 161, 170, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(0.8, 1.35 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
};
