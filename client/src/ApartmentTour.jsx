import { useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function Box({ position, size, color, ...props }) {
  return (
    <mesh position={position} castShadow receiveShadow {...props}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.82} />
    </mesh>
  );
}

function CameraControls() {
  const { camera, gl } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);

  useEffect(() => {
    controls.target.set(0, 0.75, 0);
    controls.minDistance = 5;
    controls.maxDistance = 13;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 1.42;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.update();
    return () => controls.dispose();
  }, [controls]);

  useFrame(() => controls.update());
  return null;
}

function ApartmentScene() {
  return (
    <>
      <color attach="background" args={["#e9e9df"]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 8, 5]} intensity={2} castShadow />
      <hemisphereLight args={["#fff8e9", "#a9a28d", 0.8]} />
      <group>
        <Box position={[0, -0.16, 0]} size={[6, 0.3, 5]} color="#bdab91" />
        <Box position={[0, 1.45, -2.55]} size={[6, 3.2, 0.16]} color="#eae6d9" />
        <Box position={[-3.04, 1.45, 0]} size={[0.14, 3.2, 5.2]} color="#d9d7c9" />
        <Box position={[3.04, 1.45, -0.1]} size={[0.14, 3.2, 4.9]} color="#f0ede3" />
        <Box position={[-1.35, 1.72, -2.44]} size={[1.5, 1.35, 0.08]} color="#b5d1d1" />
        <Box position={[-2.13, 1.72, -2.38]} size={[0.08, 1.5, 0.1]} color="#fffdf5" />
        <Box position={[-0.57, 1.72, -2.38]} size={[0.08, 1.5, 0.1]} color="#fffdf5" />
        <Box position={[-1.35, 1.72, -2.37]} size={[0.06, 1.45, 0.12]} color="#fffdf5" />
        <Box position={[-1.35, 1.72, -2.36]} size={[1.6, 0.07, 0.13]} color="#fffdf5" />

        <Box position={[-1.25, 0.32, 0.35]} size={[2.05, 0.48, 2.15]} color="#809176" />
        <Box position={[-1.25, 0.62, 0.96]} size={[1.95, 0.12, 0.75]} color="#b7c1aa" />
        <Box position={[-1.75, 0.73, 1.04]} size={[0.68, 0.18, 0.42]} color="#f3efe3" />
        <Box position={[-1.25, 0.56, -0.66]} size={[2.2, 0.9, 0.16]} color="#8f775b" />

        <Box position={[1.8, 0.52, -1.32]} size={[1.45, 0.12, 0.68]} color="#aa8965" />
        <Box position={[1.23, 0.25, -1.32]} size={[0.1, 0.55, 0.58]} color="#806949" />
        <Box position={[2.37, 0.25, -1.32]} size={[0.1, 0.55, 0.58]} color="#806949" />
        <Box position={[1.8, 1.03, -1.55]} size={[0.46, 0.75, 0.08]} color="#7b8998" />
        <Box position={[1.79, 0.7, -1.45]} size={[0.53, 0.06, 0.07]} color="#e9e4d7" />

        <Box position={[0.65, 0.32, 1.15]} size={[1.15, 0.48, 0.55]} color="#bd9b7a" />
        <Box position={[0.65, 0.61, 1.15]} size={[1.2, 0.12, 0.62]} color="#d6c6ad" />
        <Box position={[0.18, 0.15, 1.16]} size={[0.09, 0.36, 0.09]} color="#8f765d" />
        <Box position={[1.12, 0.15, 1.16]} size={[0.09, 0.36, 0.09]} color="#8f765d" />

        <Box position={[2.94, 1.85, 0.35]} size={[0.04, 0.95, 0.75]} color="#d5c6a9" />
        <Box position={[2.85, 0.75, -0.1]} size={[0.26, 0.08, 1.55]} color="#8f775b" />
        <Box position={[2.83, 0.89, -0.54]} size={[0.18, 0.25, 0.16]} color="#87936e" />
        <Box position={[2.83, 0.91, 0.06]} size={[0.18, 0.29, 0.17]} color="#bf906f" />
        <Box position={[2.83, 0.87, 0.48]} size={[0.18, 0.21, 0.15]} color="#9d9a77" />
      </group>
      <CameraControls />
    </>
  );
}

export default function ApartmentTour() {
  return (
    <div className="apartment-canvas">
      <Canvas camera={{ position: [8, 6, 9], fov: 42 }} shadows dpr={[1, 1.5]}>
        <ApartmentScene />
      </Canvas>
      <div className="apartment-label">VISITE 3D · MODÈLE INDICATIF</div>
      <div className="apartment-hint">Faites glisser pour visiter · molette pour zoomer</div>
    </div>
  );
}
