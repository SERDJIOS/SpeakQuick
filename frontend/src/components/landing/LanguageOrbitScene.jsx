import { Float, Html, OrbitControls, Stars } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function OrbitRing({ radius = 2.8, rotation = [0, 0, 0], color = '#7cf6b4' }) {
  return (
    <mesh rotation={rotation}>
      <torusGeometry args={[radius, 0.008, 10, 160]} />
      <meshBasicMaterial color={color} transparent opacity={0.45} />
    </mesh>
  );
}

function SignalPoints() {
  const pointsRef = useRef();
  const positions = useMemo(() => {
    const values = [];
    for (let i = 0; i < 140; i += 1) {
      const radius = 1.8 + Math.random() * 2.3;
      const angle = Math.random() * Math.PI * 2;
      const height = (Math.random() - 0.5) * 2.1;
      values.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    }
    return new Float32Array(values);
  }, []);

  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.045;
      pointsRef.current.rotation.x += delta * 0.008;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#baff4f" size={0.03} sizeAttenuation transparent opacity={0.8} />
    </points>
  );
}

function Core() {
  const group = useRef();

  useFrame((state, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * 0.18;
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.75) * 0.08;
  });

  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[1.05, 3]} />
        <meshStandardMaterial color="#0d251f" roughness={0.32} metalness={0.28} emissive="#063426" emissiveIntensity={0.55} />
      </mesh>
      <mesh scale={1.06}>
        <icosahedronGeometry args={[1.05, 2]} />
        <meshBasicMaterial color="#55f0a1" wireframe transparent opacity={0.24} />
      </mesh>
    </group>
  );
}

function FloatingLabel({ position, title, text }) {
  return (
    <Float speed={1.7} rotationIntensity={0.16} floatIntensity={0.32}>
      <Html position={position} transform distanceFactor={8} className="scene-card-wrap">
        <div className="scene-card">
          <strong>{title}</strong>
          <span>{text}</span>
        </div>
      </Html>
    </Float>
  );
}

export function LanguageOrbitScene() {
  return (
    <div className="hero-canvas" aria-hidden="true">
      <Canvas camera={{ position: [0, 0.45, 7.2], fov: 42 }} dpr={[1, 1.75]}>
        <color attach="background" args={["#061411"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[3.5, 4.2, 2.8]} intensity={2.4} color="#eafff4" />
        <pointLight position={[-3.5, -1.5, 2.5]} intensity={3.8} color="#2ee6ff" />
        <Stars radius={22} depth={10} count={1100} factor={2.6} saturation={0} fade speed={0.35} />
        <SignalPoints />
        <group position={[1.35, -0.08, 0]}>
          <Core />
          <OrbitRing radius={1.72} rotation={[Math.PI / 2.05, 0.2, 0.12]} />
          <OrbitRing radius={2.18} rotation={[1.18, -0.55, 0.55]} color="#2fdcff" />
          <OrbitRing radius={2.64} rotation={[0.75, 0.45, -0.32]} color="#f8ff7a" />
          <FloatingLabel position={[-2.95, 1.38, 0.4]} title="Homework" text="feedback loop" />
          <FloatingLabel position={[2.1, 1.7, -0.2]} title="Recordings" text="lesson archive" />
          <FloatingLabel position={[2.55, -1.45, 0.5]} title="Progress" text="clear next step" />
        </group>
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.45} maxPolarAngle={Math.PI / 1.65} minPolarAngle={Math.PI / 3.2} />
      </Canvas>
    </div>
  );
}
