import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { forwardKinematics, type Point3 } from "./roboticsKinematics";

type SceneParts = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  upperArm: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  forearm: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  shoulderJoint: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  wristJoint: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  targetMarker: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  trajectoryLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  tool: THREE.Group;
};

function vector(point: Point3) {
  return new THREE.Vector3(point[0], point[1], point[2]);
}

function placeLink(
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>,
  start: Point3,
  end: Point3,
) {
  const from = vector(start);
  const to = vector(end);
  const direction = to.clone().sub(from);
  const length = direction.length();
  mesh.position.copy(from.add(to).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );
  mesh.scale.y = length;
}

function createMaterial(color: number) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.35,
    roughness: 0.4,
  });
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Line)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) material.dispose();
  });
}

export default function RoboticsScene3D({
  baseYaw,
  shoulderAngle,
  elbowAngle,
  target,
  targetReachable = true,
  trajectory = [],
  gripperOpen = true,
  cameraPreset = "isometric",
  resetCameraKey = 0,
}: {
  baseYaw: number;
  shoulderAngle: number;
  elbowAngle: number;
  target?: Point3 | null;
  targetReachable?: boolean;
  trajectory?: Point3[];
  gripperOpen?: boolean;
  cameraPreset?: "isometric" | "top" | "side";
  resetCameraKey?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const partsRef = useRef<SceneParts | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: "low-power",
      });
    } catch {
      setError("This browser could not start WebGL. Use the keyboard controls and calculated position below.");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x0a1119, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1119);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 50);
    camera.position.set(2.4, 1.9, 3.25);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = false;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 1.5;
    controls.maxDistance = 8;
    controls.update();
    controls.saveState();

    scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x5ed9c5, 0.7);
    rimLight.position.set(-3, 2.5, -2);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(5, 20, 0x315264, 0x1b2c39);
    grid.position.y = -0.09;
    scene.add(grid);
    scene.add(new THREE.AxesHelper(0.75));

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.2, 32),
      createMaterial(0x74889b),
    );
    base.position.y = 0.02;
    scene.add(base);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.22, 0.25, 24),
      createMaterial(0x283b4c),
    );
    pedestal.position.y = 0.22;
    scene.add(pedestal);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.13, 1, 16),
      createMaterial(0x82a8ff),
    );
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.105, 1, 16),
      createMaterial(0x5ed9c5),
    );
    scene.add(upperArm, forearm);

    const jointMaterial = createMaterial(0xd7e5ee);
    const shoulderJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 20, 14),
      jointMaterial,
    );
    const wristJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 20, 14),
      jointMaterial,
    );
    scene.add(shoulderJoint, wristJoint);

    const tool = new THREE.Group();
    const toolMaterial = createMaterial(0xffbd78);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.07), toolMaterial);
    palm.position.x = 0.09;
    const fingerOne = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), toolMaterial);
    fingerOne.position.set(0.17, 0.04, 0.025);
    fingerOne.rotation.z = -0.42;
    const fingerTwo = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), toolMaterial);
    fingerTwo.position.set(0.17, -0.04, -0.025);
    fingerTwo.rotation.z = 0.42;
    tool.add(palm, fingerOne, fingerTwo);
    scene.add(tool);

    const targetMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffbd78,
        emissive: 0x5c3513,
        metalness: 0.1,
        roughness: 0.35,
      }),
    );
    targetMarker.visible = false;
    scene.add(targetMarker);
    const trajectoryLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffbd78, transparent: true, opacity: 0.78 }),
    );
    scene.add(trajectoryLine);

    partsRef.current = {
      renderer,
      scene,
      camera,
      controls,
      upperArm,
      forearm,
      shoulderJoint,
      wristJoint,
      targetMarker,
      trajectoryLine,
      tool,
    };
    setError("");

    let inViewport = true;
    const render = () => {
      if (inViewport && document.visibilityState === "visible") renderer.render(scene, camera);
    };
    controls.addEventListener("change", render);
    const onVisibilityChange = () => render();
    document.addEventListener("visibilitychange", onVisibilityChange);
    const resize = () => {
      const width = Math.max(host.clientWidth, 300);
      const height = 304;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    };

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    const visibilityObserver =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inViewport = entry.isIntersecting;
            if (inViewport) render();
          }, { threshold: 0.01 });
    observer?.observe(host);
    visibilityObserver?.observe(host);
    if (!observer) window.addEventListener("resize", resize);
    resize();

    return () => {
      observer?.disconnect();
      visibilityObserver?.disconnect();
      if (!observer) window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controls.removeEventListener("change", render);
      controls.dispose();
      partsRef.current = null;
      renderer.dispose();
      disposeScene(scene);
    };
  }, []);

  useEffect(() => {
    const parts = partsRef.current;
    if (!parts) return;
    const positions: Record<typeof cameraPreset, [number, number, number]> = {
      isometric: [2.4, 1.9, 3.25],
      top: [0.1, 4.6, 0.1],
      side: [4.4, 1.5, 0.2],
    };
    parts.camera.position.set(...positions[cameraPreset]);
    parts.controls.target.set(0, 0.9, 0);
    parts.controls.update();
    parts.controls.saveState();
    parts.renderer.render(parts.scene, parts.camera);
  }, [cameraPreset]);

  useEffect(() => {
    const parts = partsRef.current;
    if (!parts) return;
    parts.controls.reset();
    parts.renderer.render(parts.scene, parts.camera);
  }, [resetCameraKey]);

  useEffect(() => {
    const parts = partsRef.current;
    if (!parts) return;
    const pose = forwardKinematics(baseYaw, shoulderAngle, elbowAngle);
    placeLink(parts.upperArm, pose.origin, pose.shoulder);
    placeLink(parts.forearm, pose.shoulder, pose.endEffector);
    parts.shoulderJoint.position.copy(vector(pose.shoulder));
    parts.wristJoint.position.copy(vector(pose.endEffector));
    parts.tool.position.copy(vector(pose.endEffector));
    const fingerOne = parts.tool.children[1];
    const fingerTwo = parts.tool.children[2];
    fingerOne.position.z = gripperOpen ? 0.025 : 0.012;
    fingerTwo.position.z = gripperOpen ? -0.025 : -0.012;
    if (target) {
      parts.targetMarker.visible = true;
      parts.targetMarker.position.copy(vector(target));
      parts.targetMarker.material.color.set(targetReachable ? 0xffbd78 : 0xff6f70);
    } else {
      parts.targetMarker.visible = false;
    }
    const oldTrajectory = parts.trajectoryLine.geometry;
    parts.trajectoryLine.geometry = new THREE.BufferGeometry().setFromPoints(
      trajectory.map(vector),
    );
    oldTrajectory.dispose();
    parts.renderer.render(parts.scene, parts.camera);
  }, [baseYaw, elbowAngle, gripperOpen, shoulderAngle, target, targetReachable, trajectory]);

  return (
    <>
      <canvas ref={canvasRef} className="tl-3d-canvas" aria-hidden="true" />
      {error && <p className="tl-3d-error" role="status">{error}</p>}
    </>
  );
}
