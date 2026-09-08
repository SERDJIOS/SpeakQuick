import { Component, Suspense, useRef } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { SRGBColorSpace, TextureLoader } from 'three';

class SceneBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Earth({ onReady }) {
  const earth = useRef();
  const firstFrame = useRef(true);
  const texture = useLoader(TextureLoader, '/textures/earth-day.jpg');
  texture.colorSpace = SRGBColorSpace;

  useFrame((_, delta) => {
    earth.current.rotation.y += Math.min(delta, 0.05) * 0.45;
    if (firstFrame.current) {
      firstFrame.current = false;
      onReady();
    }
  });

  return (
    <group rotation={[0.08, 0, 0.15]}>
      <mesh ref={earth} rotation={[0, 3.3, 0]}>
        <sphereGeometry args={[1.35, 64, 48]} />
        <meshStandardMaterial map={texture} roughness={0.85} metalness={0} />
      </mesh>
    </group>
  );
}

export default function EarthScene({ onReady }) {
  return (
    <SceneBoundary>
      <Canvas
        camera={{ position: [0, 0, 4.5], fov: 40 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
        fallback={null}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[-3, 3, 5]} intensity={2.5} color="#fff3df" />
        <directionalLight position={[3, -1, -2]} intensity={1.6} color="#8ddcff" />
        <Suspense fallback={null}>
          <Earth onReady={onReady} />
        </Suspense>
      </Canvas>
    </SceneBoundary>
  );
}
