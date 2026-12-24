export type Point3 = [number, number, number];

export interface ArmPose {
  origin: Point3;
  shoulder: Point3;
  endEffector: Point3;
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
