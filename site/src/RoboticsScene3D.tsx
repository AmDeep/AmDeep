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
type VisualPose = { angles: { baseYaw: number; shoulderAngle: number; elbowAngle: number }; target: THREE.Vector3; gripper: number };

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
  focusedPart = "wrist",
  reducedMotion = false,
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
  focusedPart?: "base" | "shoulder" | "wrist" | "gripper";
  reducedMotion?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const partsRef = useRef<SceneParts | null>(null);
  const visualPoseRef = useRef<VisualPose>({
    angles: { baseYaw: 24, shoulderAngle: 42, elbowAngle: -58 },
    target: new THREE.Vector3(),
    gripper: 1,
  });
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const context = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        powerPreference: "low-power",
      });
      if (!context) {
        setError("This browser could not start WebGL 2. Use the keyboard controls and calculated position below.");
        return;
      }
      renderer = new THREE.WebGLRenderer({
        canvas,
        context,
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
    const focusPoints: Record<NonNullable<typeof focusedPart>, THREE.Vector3> = {
      base: new THREE.Vector3(0, 0.12, 0),
      shoulder: new THREE.Vector3(0, 0.72, 0),
      wrist: new THREE.Vector3(0, 1.25, 0),
      gripper: new THREE.Vector3(0.18, 1.25, 0),
    };
    const target = focusPoints[focusedPart];
    const offset = new THREE.Vector3(...positions[cameraPreset]).sub(new THREE.Vector3(0, 0.9, 0));
    const startPosition = parts.camera.position.clone();
    const startTarget = parts.controls.target.clone();
    const endPosition = target.clone().add(offset);
    let frame = 0;
    const animateFocus = (now: number) => {
      const progress = reducedMotion ? 1 : Math.min(1, (now - startTime) / 360);
      const eased = 1 - Math.pow(1 - progress, 3);
      parts.camera.position.copy(startPosition).lerp(endPosition, eased);
      parts.controls.target.copy(startTarget).lerp(target, eased);
      parts.controls.update();
      parts.renderer.render(parts.scene, parts.camera);
      if (progress < 1) frame = requestAnimationFrame(animateFocus);
    };
    const startTime = performance.now();
    if (reducedMotion) {
      parts.camera.position.copy(endPosition);
      parts.controls.target.copy(target);
      parts.controls.update();
      parts.renderer.render(parts.scene, parts.camera);
    } else {
      frame = requestAnimationFrame(animateFocus);
    }
    return () => cancelAnimationFrame(frame);
  }, [cameraPreset, focusedPart, reducedMotion]);

  useEffect(() => {
    const parts = partsRef.current;
    if (!parts) return;
    parts.controls.reset();
    parts.renderer.render(parts.scene, parts.camera);
  }, [resetCameraKey]);

  useEffect(() => {
    const parts = partsRef.current;
    if (!parts) return;
    const fingerOne = parts.tool.children[1];
    const fingerTwo = parts.tool.children[2];
    const startAngles = { ...visualPoseRef.current.angles };
    const startTarget = visualPoseRef.current.target.clone();
    const startGripper = visualPoseRef.current.gripper;
    const endAngles = { baseYaw, shoulderAngle, elbowAngle };
    const endTarget = target ? vector(target) : startTarget.clone();
    const endGripper = gripperOpen ? 1 : 0;
    const startTime = performance.now();
    let animationFrame = 0;
    const renderPose = (progress: number) => {
      const eased = 1 - Math.pow(1 - progress, 3);
      const angles = {
        baseYaw: THREE.MathUtils.lerp(startAngles.baseYaw, endAngles.baseYaw, eased),
        shoulderAngle: THREE.MathUtils.lerp(startAngles.shoulderAngle, endAngles.shoulderAngle, eased),
        elbowAngle: THREE.MathUtils.lerp(startAngles.elbowAngle, endAngles.elbowAngle, eased),
      };
      const pose = forwardKinematics(angles.baseYaw, angles.shoulderAngle, angles.elbowAngle);
      placeLink(parts.upperArm, pose.origin, pose.shoulder);
      placeLink(parts.forearm, pose.shoulder, pose.endEffector);
      parts.shoulderJoint.position.copy(vector(pose.shoulder));
      parts.wristJoint.position.copy(vector(pose.endEffector));
      parts.tool.position.copy(vector(pose.endEffector));
      const grip = THREE.MathUtils.lerp(startGripper, endGripper, eased);
      fingerOne.position.z = THREE.MathUtils.lerp(0.012, 0.025, grip);
      fingerTwo.position.z = -fingerOne.position.z;
      const currentTarget = startTarget.clone().lerp(endTarget, eased);
      parts.targetMarker.visible = Boolean(target);
      if (target) {
        parts.targetMarker.position.copy(currentTarget);
        parts.targetMarker.material.color.set(targetReachable ? 0xffbd78 : 0xff6f70);
      }
      visualPoseRef.current = { angles, target: currentTarget, gripper: grip };
      parts.renderer.render(parts.scene, parts.camera);
    };
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 360);
      renderPose(progress);
      if (progress < 1) animationFrame = requestAnimationFrame(animate);
    };
    if (reducedMotion) renderPose(1);
    else animationFrame = requestAnimationFrame(animate);
    const oldTrajectory = parts.trajectoryLine.geometry;
    parts.trajectoryLine.geometry = new THREE.BufferGeometry().setFromPoints(
      trajectory.map(vector),
    );
    oldTrajectory.dispose();
    return () => cancelAnimationFrame(animationFrame);
  }, [baseYaw, elbowAngle, gripperOpen, shoulderAngle, target, targetReachable, trajectory, reducedMotion]);

  return (
    <>
      <canvas ref={canvasRef} className="tl-3d-canvas" aria-hidden="true" />
      {error && <p className="tl-3d-error" role="status">{error}</p>}
    </>
  );
}
