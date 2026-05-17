import { useEffect, useRef } from "react";
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Color,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  Points,
  Group,
  Vector3,
  AdditiveBlending,
} from "three";

interface ParticleSphereProps {
  particlesCount?: number;
  speed?: number;
  scale?: number;
  sphereColor?: string;
  cursorRadius?: number;
  cursorStrength?: number;
  className?: string;
  style?: React.CSSProperties;
}

// Custom shader for glassy, glowing particles
const vertexShader = `
  attribute float aOpacity;
  varying float vOpacity;
  varying float vDepth;
  uniform float uSize;
  
  void main() {
    vOpacity = aOpacity;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mvPosition.z;
    gl_PointSize = uSize * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform vec3 uColor;
  uniform vec3 uGlowColor;
  varying float vOpacity;
  varying float vDepth;
  
  void main() {
    // Soft circular particle with glow
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    
    // Glass-like: bright center, soft falloff
    float coreBrightness = smoothstep(0.5, 0.0, dist);
    float glowRing = smoothstep(0.5, 0.15, dist) * smoothstep(0.0, 0.2, dist);
    
    // Depth-based fade for 3D feel
    float depthFade = smoothstep(5.0, 1.5, vDepth);
    
    vec3 color = mix(uGlowColor, uColor, coreBrightness * 0.7);
    color += uColor * glowRing * 0.3;
    
    float alpha = coreBrightness * 0.85 * vOpacity * depthFade;
    alpha += glowRing * 0.15 * vOpacity * depthFade;
    
    gl_FragColor = vec4(color, alpha);
  }
`;

export default function ParticleSphere({
  particlesCount = 1200,
  speed = 0.4,
  scale = 0.5,
  sphereColor = "#7ecfdf",
  cursorRadius = 150,
  cursorStrength = 0.5,
  className,
  style,
}: ParticleSphereProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth || 400;
    const h = container.clientHeight || 400;
    const overflow = 2.5;
    const cw = w * overflow;
    const ch = h * overflow;

    const scene = new Scene();
    const baseFOV = 50;
    const adjustedFOV =
      2 * Math.atan(Math.tan((baseFOV * Math.PI) / 180 / 2) * overflow) * (180 / Math.PI);
    const camera = new PerspectiveCamera(adjustedFOV, cw / ch, 0.1, 1000);

    const scaleMultiplier = 0.25 + scale * 1.0;
    const sphereRadius = 1.0 * scaleMultiplier;
    const cameraDistance = Math.max(3, sphereRadius + 1);
    camera.position.z = cameraDistance;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(cw, ch);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = "srgb";

    const canvas = renderer.domElement;
    canvas.style.position = "absolute";
    const ox = (cw - w) / 2;
    const oy = (ch - h) / 2;
    canvas.style.left = `-${ox}px`;
    canvas.style.top = `-${oy}px`;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    canvas.style.display = "block";
    container.appendChild(canvas);

    const colorObj = new Color(sphereColor);
    const glowColor = new Color(sphereColor).lerp(new Color("#ffffff"), 0.6);

    // Fibonacci sphere distribution
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const vertices: number[] = [];
    const opacities: number[] = [];
    const basePositions: Vector3[] = [];
    const displacements: Vector3[] = [];
    const velocities: Vector3[] = [];

    for (let i = 0; i < particlesCount; i++) {
      const y = 1 - (i / (particlesCount - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      const px = x * sphereRadius;
      const py = y * sphereRadius;
      const pz = z * sphereRadius;

      vertices.push(px, py, pz);
      opacities.push(0.5 + Math.random() * 0.5); // Varying opacity for glass effect
      basePositions.push(new Vector3(px, py, pz));
      displacements.push(new Vector3(0, 0, 0));
      velocities.push(new Vector3(0, 0, 0));
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("aOpacity", new Float32BufferAttribute(opacities, 1));

    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: colorObj },
        uGlowColor: { value: glowColor },
        uSize: { value: 4.0 + scale * 6.0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });

    const points = new Points(geometry, material);
    const group = new Group();
    group.add(points);
    scene.add(group);

    // Animation state
    const rotationSpeedVal = speed * 0.03;
    let rotation = { x: 0, y: 0 };
    let animFrameId: number | null = null;
    let lastFrameTime = performance.now();
    const targetDelta = 1000 / 60;

    // Mouse tracking
    let mouse: { x: number; y: number } | null = null;

    // Much stronger force for visible nano-particle dissociation
    const strengthMapped = cursorStrength * 40;

    // Reusable vectors to reduce GC
    const _worldPos = new Vector3();
    const _projected = new Vector3();

    const animate = () => {
      const now = performance.now();
      const dt = now - lastFrameTime;
      lastFrameTime = now;
      const df = Math.min(dt / targetDelta, 3); // Cap delta to avoid jumps

      rotation.x += rotationSpeedVal * 0.1 * df;
      group.rotation.y = rotation.x;
      group.rotation.x = rotation.y;
      group.updateMatrixWorld(true);

      const posAttr = geometry.getAttribute("position");
      let needsUpdate = false;

      for (let i = 0; i < particlesCount; i++) {
        const base = basePositions[i];
        const disp = displacements[i];
        const vel = velocities[i];

        // Apply cursor repulsion force
        if (mouse) {
          _worldPos.copy(base).add(disp);
          _worldPos.applyMatrix4(group.matrixWorld);
          _projected.copy(_worldPos).project(camera);

          const sx = ((_projected.x + 1) / 2) * cw;
          const sy = ((-_projected.y + 1) / 2) * ch;

          const dx = sx - mouse.x;
          const dy = sy - mouse.y;
          const distSq = dx * dx + dy * dy;
          const rSq = cursorRadius * cursorRadius;

          if (distSq < rSq && distSq > 0) {
            const dist = Math.sqrt(distSq);
            const normalizedDist = dist / cursorRadius;
            const force = Math.pow(1 - normalizedDist, 2) * strengthMapped * df * 0.015;
            const angle = Math.atan2(dy, dx);

            // Push outward along sphere normal + screen-space repulsion
            const nx = base.x, ny = base.y, nz = base.z;
            const nLen = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
            const outwardForce = force * 0.3;
            vel.x += (-Math.cos(angle) * force * 0.02) + (nx/nLen) * outwardForce * 0.02;
            vel.y += (Math.sin(angle) * force * 0.02) + (ny/nLen) * outwardForce * 0.02;
            vel.z += (nz/nLen) * outwardForce * 0.02;
          }
        }

        // Apply velocity to displacement (momentum)
        disp.addScaledVector(vel, df);

        // Friction on velocity
        const frictionFactor = Math.pow(0.88, df);
        vel.multiplyScalar(frictionFactor);

        // Spring force back to original position (stronger = faster return)
        const springForce = 0.04 * df;
        disp.multiplyScalar(1 - springForce);

        // Check if particle moved
        if (Math.abs(disp.x) > 0.0001 || Math.abs(disp.y) > 0.0001 || Math.abs(disp.z) > 0.0001 ||
            Math.abs(vel.x) > 0.0001 || Math.abs(vel.y) > 0.0001 || Math.abs(vel.z) > 0.0001) {
          needsUpdate = true;
        }

        posAttr.setXYZ(i, base.x + disp.x, base.y + disp.y, base.z + disp.z);
      }

      if (needsUpdate) {
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      animFrameId = requestAnimationFrame(animate);
    };

    animFrameId = requestAnimationFrame(animate);

    // Mouse handlers - listen on window for smooth tracking
    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      // Extend detection area slightly beyond container
      const margin = 50;
      if (mx >= -margin && mx <= rect.width + margin && my >= -margin && my <= rect.height + margin) {
        mouse = { x: mx + ox, y: my + oy };
      } else {
        mouse = null;
      }
    };
    const onMouseLeave = () => { mouse = null; };

    window.addEventListener("mousemove", onMouseMove);
    container.addEventListener("mouseleave", onMouseLeave);

    return () => {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      window.removeEventListener("mousemove", onMouseMove);
      container.removeEventListener("mouseleave", onMouseLeave);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }, [particlesCount, speed, scale, sphereColor, cursorRadius, cursorStrength]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: "relative", overflow: "hidden", ...style }}
    />
  );
}
