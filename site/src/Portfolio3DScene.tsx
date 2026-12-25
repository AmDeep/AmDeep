import { Canvas } from "@react-three/fiber";
import { Float, Line, OrbitControls } from "@react-three/drei";
import { useMemo } from "react";

function NetworkScene({
  categories,
  selectedCategory,
  onSelectCategory,
  reduced,
  paused,
}: {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  reduced: boolean;
  paused: boolean;
}) {
  const nodes = useMemo(() => {
    const radius = 1.38;
    return categories.map((category, index) => {
      const angle = (index / Math.max(categories.length, 1)) * Math.PI * 2 - Math.PI / 2;
      return { category, position: [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.66, 0] as [number, number, number] };
    });
  }, [categories]);

  return (
    <>
      <ambientLight intensity={1.5} />
      <pointLight position={[2, 2, 3]} intensity={20} color="#65e5d0" />
      <pointLight position={[-2, -1, -2]} intensity={14} color="#8ca7d6" />
      <OrbitControls enablePan={false} enableZoom={false} enableRotate={!reduced} enableDamping={!reduced} dampingFactor={0.08} />
      <group rotation={[0, 0, 0.12]}>
        <mesh><torusGeometry args={[1.03, 0.007, 8, 96]} /><meshBasicMaterial color="#385b68" transparent opacity={0.65} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.72, 0.005, 8, 96]} /><meshBasicMaterial color="#416c72" transparent opacity={0.48} /></mesh>
        {nodes.map(({ category, position }) => (
          <Line key={category} points={[[0, 0, 0], position]} color={selectedCategory === category ? "#73ead6" : "#42606b"} transparent opacity={selectedCategory === category ? 0.78 : 0.34} lineWidth={1} />
        ))}
        {nodes.map(({ category, position }, index) => (
          <Float key={category} speed={paused || reduced ? 0 : 0.6 + index * 0.08} rotationIntensity={0.08} floatIntensity={reduced || paused ? 0 : 0.1}>
            <mesh
              position={position}
              onClick={(event) => { event.stopPropagation(); onSelectCategory(category); }}
              onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = "pointer"; }}
              onPointerOut={() => { document.body.style.cursor = ""; }}
            >
              <icosahedronGeometry args={[selectedCategory === category ? 0.15 : 0.105, 1]} />
              <meshStandardMaterial color={selectedCategory === category ? "#70e5d0" : "#7795a3"} emissive={selectedCategory === category ? "#1e796e" : "#142c36"} roughness={0.27} metalness={0.42} />
            </mesh>
          </Float>
        ))}
        <Float speed={paused || reduced ? 0 : 0.42} floatIntensity={paused || reduced ? 0 : 0.06} rotationIntensity={0.035}>
          <mesh><icosahedronGeometry args={[0.43, 2]} /><meshStandardMaterial color="#172d38" emissive="#0b2828" roughness={0.32} metalness={0.55} wireframe /></mesh>
        </Float>
      </group>
    </>
  );
}

export default function Portfolio3DScene(props: {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  reduced: boolean;
  paused: boolean;
}) {
  return (
    <Canvas frameloop={props.paused || props.reduced ? "demand" : "always"} camera={{ position: [0, 0, 4.7], fov: 42 }} dpr={[1, 1.4]} gl={{ antialias: false, powerPreference: "low-power", alpha: true }}>
      <NetworkScene {...props} />
    </Canvas>
  );
}
