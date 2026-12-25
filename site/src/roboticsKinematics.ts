export type Point3 = [number, number, number];

export interface ArmPose {
  origin: Point3;
  shoulder: Point3;
  endEffector: Point3;
}

export interface JointAngles {
  baseYaw: number;
  shoulderAngle: number;
  elbowAngle: number;
}

export interface JointLimit {
  min: number;
  max: number;
}

export const defaultJointLimits: Record<keyof JointAngles, JointLimit> = {
  baseYaw: { min: -75, max: 75 },
  shoulderAngle: { min: -15, max: 100 },
  elbowAngle: { min: -110, max: 15 },
};

export interface InverseKinematicsResult {
  reachable: boolean;
  angles?: JointAngles;
  reason: string;
}

export function clampJointAngles(angles: JointAngles): JointAngles {
  return {
    baseYaw: Math.max(defaultJointLimits.baseYaw.min, Math.min(defaultJointLimits.baseYaw.max, angles.baseYaw)),
    shoulderAngle: Math.max(defaultJointLimits.shoulderAngle.min, Math.min(defaultJointLimits.shoulderAngle.max, angles.shoulderAngle)),
    elbowAngle: Math.max(defaultJointLimits.elbowAngle.min, Math.min(defaultJointLimits.elbowAngle.max, angles.elbowAngle)),
  };
}

export function validateJointAngles(angles: JointAngles) {
  return (Object.keys(defaultJointLimits) as (keyof JointAngles)[]).every(
    (joint) =>
      Number.isFinite(angles[joint]) &&
      angles[joint] >= defaultJointLimits[joint].min &&
      angles[joint] <= defaultJointLimits[joint].max,
  );
}

export function forwardKinematics(baseYaw: number, shoulderAngle: number, elbowAngle: number): ArmPose {
  const yaw = (baseYaw * Math.PI) / 180;
  const shoulder = (shoulderAngle * Math.PI) / 180;
  const elbow = (elbowAngle * Math.PI) / 180;
  const upperLength = 0.95;
  const forearmLength = 0.75;
  const origin: Point3 = [0, 0.18, 0];
  const shoulderPoint: Point3 = [
    upperLength * Math.cos(shoulder) * Math.cos(yaw),
    origin[1] + upperLength * Math.sin(shoulder),
    upperLength * Math.cos(shoulder) * Math.sin(yaw),
  ];
  const totalPitch = shoulder + elbow;
  const endEffector: Point3 = [
    shoulderPoint[0] + forearmLength * Math.cos(totalPitch) * Math.cos(yaw),
    shoulderPoint[1] + forearmLength * Math.sin(totalPitch),
    shoulderPoint[2] + forearmLength * Math.cos(totalPitch) * Math.sin(yaw),
  ];

  return { origin, shoulder: shoulderPoint, endEffector };
}

export function inverseKinematics(x: number, y: number, z: number): InverseKinematicsResult {
  if (![x, y, z].every(Number.isFinite)) {
    return { reachable: false, reason: "Target coordinates must be finite numbers." };
  }
  const upperLength = 0.95;
  const forearmLength = 0.75;
  const vertical = y - 0.18;
  const radius = Math.hypot(x, z);
  const distance = Math.hypot(radius, vertical);
  if (distance > upperLength + forearmLength || distance < Math.abs(upperLength - forearmLength)) {
    return { reachable: false, reason: "Target falls outside the illustrative two-link workspace." };
  }
  const baseYaw = (Math.atan2(z, x) * 180) / Math.PI;
  const cosineElbow = Math.max(
    -1,
    Math.min(1, (distance ** 2 - upperLength ** 2 - forearmLength ** 2) / (2 * upperLength * forearmLength)),
  );
  const elbowCandidates = [-1, 1].map((sign) => sign * Math.acos(cosineElbow));
  const candidates = elbowCandidates.map((elbowRadians) => {
    const shoulderRadians =
      Math.atan2(vertical, radius) -
      Math.atan2(forearmLength * Math.sin(elbowRadians), upperLength + forearmLength * Math.cos(elbowRadians));
    return {
      baseYaw,
      shoulderAngle: (shoulderRadians * 180) / Math.PI,
      elbowAngle: (elbowRadians * 180) / Math.PI,
    };
  });
  const valid = candidates
    .filter(validateJointAngles)
    .sort((left, right) => Math.abs(left.elbowAngle + 58) - Math.abs(right.elbowAngle + 58));
  if (!valid.length) {
    return {
      reachable: false,
      reason: "The target is geometrically reachable, but both inverse-kinematics solutions exceed the illustrative joint limits.",
    };
  }
  return {
    reachable: true,
    angles: valid[0],
    reason: "A joint-limit-valid illustrative pose was found.",
  };
}

export function interpolateJointTrajectory(
  from: JointAngles,
  to: JointAngles,
  steps: number,
): JointAngles[] {
  const count = Math.max(1, Math.floor(steps));
  return Array.from({ length: count + 1 }, (_, index) => {
    const ratio = index / count;
    return clampJointAngles({
      baseYaw: from.baseYaw + (to.baseYaw - from.baseYaw) * ratio,
      shoulderAngle: from.shoulderAngle + (to.shoulderAngle - from.shoulderAngle) * ratio,
      elbowAngle: from.elbowAngle + (to.elbowAngle - from.elbowAngle) * ratio,
    });
  });
}
