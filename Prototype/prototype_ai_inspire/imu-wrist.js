"use strict";

// HI13M0N / HiPNUC serial parser and attitude-to-wrist-handle mapper.
// Binary layout matches E:\桌面\Pikachu\imu\test\parser.js (HI91, HI92, HI81).
// IMU COORD 0 frame: +X Right, +Y Forward, +Z Up; Euler order Z-X-Y: Rz(yaw)*Rx(pitch)*Ry(roll).
// CAD wrist frame:   +X Forward, +Y Left, +Z Up.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ImuWrist = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  // Change of basis from IMU COORD 0 (+X right, +Y fwd, +Z up) to CAD (+X fwd, +Y left, +Z up).
  const C_IMU_TO_CAD = [[0, 1, 0], [-1, 0, 0], [0, 0, 1]];
  const C_IMU_TO_CAD_T = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function crc16(bytes) {
    let crc = 0;
    for (let i = 0; i < bytes.length; i++) {
      if (i === 4 || i === 5) continue;
      crc ^= bytes[i] << 8;
      for (let k = 0; k < 8; k++) {
        crc = ((crc << 1) ^ (crc & 32768 ? 0x1021 : 0)) & 65535;
      }
    }
    return crc;
  }

  function matT(A) {
    return [
      [A[0][0], A[1][0], A[2][0]],
      [A[0][1], A[1][1], A[2][1]],
      [A[0][2], A[1][2], A[2][2]],
    ];
  }

  function matMul(A, B) {
    return [
      [
        A[0][0] * B[0][0] + A[0][1] * B[1][0] + A[0][2] * B[2][0],
        A[0][0] * B[0][1] + A[0][1] * B[1][1] + A[0][2] * B[2][1],
        A[0][0] * B[0][2] + A[0][1] * B[1][2] + A[0][2] * B[2][2],
      ],
      [
        A[1][0] * B[0][0] + A[1][1] * B[1][0] + A[1][2] * B[2][0],
        A[1][0] * B[0][1] + A[1][1] * B[1][1] + A[1][2] * B[2][1],
        A[1][0] * B[0][2] + A[1][1] * B[1][2] + A[1][2] * B[2][2],
      ],
      [
        A[2][0] * B[0][0] + A[2][1] * B[1][0] + A[2][2] * B[2][0],
        A[2][0] * B[0][1] + A[2][1] * B[1][1] + A[2][2] * B[2][1],
        A[2][0] * B[0][2] + A[2][1] * B[1][2] + A[2][2] * B[2][2],
      ],
    ];
  }

  function matVec(M, v) {
    return [
      M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
      M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
      M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
    ];
  }

  function rotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [[1, 0, 0], [0, c, -s], [0, s, c]];
  }

  function rotY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  }

  function rotZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  }

  function rotAxis(axis, q) {
    const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
    const x = axis[0] / len, y = axis[1] / len, z = axis[2] / len;
    const c = Math.cos(q), s = Math.sin(q), u = 1 - c;
    return [
      [c + x * x * u, x * y * u - z * s, x * z * u + y * s],
      [y * x * u + z * s, c + y * y * u, y * z * u - x * s],
      [z * x * u - y * s, z * y * u + x * s, c + z * z * u],
    ];
  }

  function rotRpy(rpy) {
    if (!rpy) return I3;
    return matMul(rotZ(rpy[2] || 0), matMul(rotY(rpy[1] || 0), rotX(rpy[0] || 0)));
  }

  function eulerZxyToMat(rollDeg, pitchDeg, yawDeg) {
    return matMul(rotZ(yawDeg * DEG2RAD), matMul(rotX(pitchDeg * DEG2RAD), rotY(rollDeg * DEG2RAD)));
  }

  function eulerXyzToMat(rx, ry, rz) {
    return matMul(rotX(rx), matMul(rotY(ry), rotZ(rz)));
  }

  function matToEulerXyz(R) {
    const sy = clamp(R[0][2], -1, 1);
    const ry = Math.asin(sy);
    if (Math.abs(sy) < 0.999999) {
      return [Math.atan2(-R[1][2], R[2][2]), ry, Math.atan2(-R[0][1], R[0][0])];
    }
    return [Math.atan2(R[2][1], R[1][1]), ry, 0];
  }

  function quatToMat(q) {
    const norm = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    const w = q[0] / norm, x = q[1] / norm, y = q[2] / norm, z = q[3] / norm;
    return [
      [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
      [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
      [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
    ];
  }

  function matToQuat(R) {
    const tr = R[0][0] + R[1][1] + R[2][2];
    let w, x, y, z;
    if (tr > 0) {
      const s = Math.sqrt(tr + 1) * 2;
      w = 0.25 * s;
      x = (R[2][1] - R[1][2]) / s;
      y = (R[0][2] - R[2][0]) / s;
      z = (R[1][0] - R[0][1]) / s;
    } else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) {
      const s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2;
      w = (R[2][1] - R[1][2]) / s;
      x = 0.25 * s;
      y = (R[0][1] + R[1][0]) / s;
      z = (R[0][2] + R[2][0]) / s;
    } else if (R[1][1] > R[2][2]) {
      const s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2;
      w = (R[0][2] - R[2][0]) / s;
      x = (R[0][1] + R[1][0]) / s;
      y = 0.25 * s;
      z = (R[1][2] + R[2][1]) / s;
    } else {
      const s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2;
      w = (R[1][0] - R[0][1]) / s;
      x = (R[0][2] + R[2][0]) / s;
      y = (R[1][2] + R[2][1]) / s;
      z = 0.25 * s;
    }
    const n = Math.hypot(w, x, y, z) || 1;
    return [w / n, x / n, y / n, z / n];
  }

  function slerpQuat(qPrev, qNext, alpha) {
    const t = clamp(alpha, 0, 1);
    const w0 = qPrev[0], x0 = qPrev[1], y0 = qPrev[2], z0 = qPrev[3];
    let w1 = qNext[0], x1 = qNext[1], y1 = qNext[2], z1 = qNext[3];
    let dot = w0 * w1 + x0 * x1 + y0 * y1 + z0 * z1;
    if (dot < 0) {
      dot = -dot;
      w1 = -w1;
      x1 = -x1;
      y1 = -y1;
      z1 = -z1;
    }
    let s0, s1;
    if (dot > 0.9995) {
      s0 = 1 - t;
      s1 = t;
    } else {
      const theta = Math.acos(clamp(dot, -1, 1));
      const sinT = Math.sin(theta);
      s0 = Math.sin((1 - t) * theta) / sinT;
      s1 = Math.sin(t * theta) / sinT;
    }
    const w = s0 * w0 + s1 * w1;
    const x = s0 * x0 + s1 * x1;
    const y = s0 * y0 + s1 * y1;
    const z = s0 * z0 + s1 * z1;
    const n = Math.hypot(w, x, y, z) || 1;
    return [w / n, x / n, y / n, z / n];
  }

  function so3Log(R) {
    const cosTheta = clamp((R[0][0] + R[1][1] + R[2][2] - 1) * 0.5, -1, 1);
    const theta = Math.acos(cosTheta);
    if (theta < 1e-7) {
      return [
        0.5 * (R[2][1] - R[1][2]),
        0.5 * (R[0][2] - R[2][0]),
        0.5 * (R[1][0] - R[0][1]),
      ];
    }
    if (Math.PI - theta < 1e-5) {
      const diag = [R[0][0], R[1][1], R[2][2]];
      let i = 0;
      if (diag[1] > diag[i]) i = 1;
      if (diag[2] > diag[i]) i = 2;
      const v = [R[0][i], R[1][i], R[2][i]];
      v[i] += 1;
      const n = Math.hypot(v[0], v[1], v[2]) || 1;
      return [(v[0] / n) * theta, (v[1] / n) * theta, (v[2] / n) * theta];
    }
    const k = theta / (2 * Math.sin(theta));
    return [
      k * (R[2][1] - R[1][2]),
      k * (R[0][2] - R[2][0]),
      k * (R[1][0] - R[0][1]),
    ];
  }

  function solve3x3(A, b) {
    const M = [
      [A[0][0], A[0][1], A[0][2], b[0]],
      [A[1][0], A[1][1], A[1][2], b[1]],
      [A[2][0], A[2][1], A[2][2], b[2]],
    ];
    for (let col = 0; col < 3; col++) {
      let pivot = col;
      for (let r = col + 1; r < 3; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
      }
      if (Math.abs(M[pivot][col]) < 1e-12) return [0, 0, 0];
      if (pivot !== col) {
        const tmp = M[col];
        M[col] = M[pivot];
        M[pivot] = tmp;
      }
      const div = M[col][col];
      for (let c = col; c < 4; c++) M[col][c] /= div;
      for (let r = 0; r < 3; r++) {
        if (r === col) continue;
        const f = M[r][col];
        for (let c = col; c < 4; c++) M[r][c] -= f * M[col][c];
      }
    }
    return [M[0][3], M[1][3], M[2][3]];
  }

  function relativeCadRotation(R_ref, R_curr) {
    const R_rel_imu = matMul(matT(R_ref), R_curr);
    return matMul(C_IMU_TO_CAD, matMul(R_rel_imu, C_IMU_TO_CAD_T));
  }

  function forwardWristRotation(joints, qRad) {
    let R = I3;
    const axes = [];
    for (let i = 0; i < 3; i++) {
      const j = joints[i];
      if (j.rpy) R = matMul(R, rotRpy(j.rpy));
      axes.push(matVec(R, j.axis));
      R = matMul(R, rotAxis(j.axis, qRad[i]));
    }
    return { R, axes };
  }

  function solveWristAngles(kind, R_target_cad, models, prevDeg, opts) {
    const model = models && models[kind];
    if (!model || !Array.isArray(model.joints) || model.joints.length < 3) {
      throw new Error("Missing wrist joint model for: " + kind);
    }
    const js = model.joints.slice(0, 3);
    const scale = opts && Number.isFinite(opts.scale) ? opts.scale : 1;
    const invert = opts && Array.isArray(opts.invert) ? opts.invert : [false, false, false];

    const [rx, ry, rz] = matToEulerXyz(R_target_cad);
    // Display relative IMU angles: Roll (around forward), Pitch (nose-up), Yaw (left).
    const relDeg = [rx * RAD2DEG, -ry * RAD2DEG, rz * RAD2DEG];

    const rxS = rx * scale * (invert[0] ? -1 : 1);
    const ryS = ry * scale * (invert[1] ? -1 : 1);
    const rzS = rz * scale * (invert[2] ? -1 : 1);

    const hasRpy = js.some(j => j.rpy && (j.rpy[0] || j.rpy[1] || j.rpy[2]));
    let rawDeg;
    if (!hasRpy) {
      // Variants A/B/C place the grip behind the yaw pivot (tcp.x < 0), so invert yaw to match handle swing direction.
      const yawSign = js[2].axis[2] * (model.tcp && model.tcp[0] < 0 ? -1 : 1);
      rawDeg = [
        rxS * RAD2DEG * js[0].axis[0],
        ryS * RAD2DEG * js[1].axis[1],
        rzS * RAD2DEG * yawSign,
      ];
    } else {
      const R_scaled = eulerXyzToMat(rxS, ryS, rzS);
      const R0T = matT(forwardWristRotation(js, [0, 0, 0]).R);
      const q = Array.isArray(prevDeg) && prevDeg.length === 3 && prevDeg.every(Number.isFinite)
        ? [prevDeg[0] * DEG2RAD, prevDeg[1] * DEG2RAD, prevDeg[2] * DEG2RAD]
        : [rxS * js[0].axis[0], ryS * js[1].axis[1], rzS * js[2].axis[2]];
      const lambda = 1e-3;
      for (let iter = 0; iter < 6; iter++) {
        const { R, axes } = forwardWristRotation(js, q);
        const R_rel = matMul(R, R0T);
        const e = so3Log(matMul(R_scaled, matT(R_rel)));
        if (Math.hypot(e[0], e[1], e[2]) < 1e-6) break;
        const JtJ = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        const Jte = [0, 0, 0];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            JtJ[r][c] =
              axes[r][0] * axes[c][0] +
              axes[r][1] * axes[c][1] +
              axes[r][2] * axes[c][2] +
              (r === c ? lambda : 0);
          }
          Jte[r] = axes[r][0] * e[0] + axes[r][1] * e[1] + axes[r][2] * e[2];
        }
        const dq = solve3x3(JtJ, Jte);
        q[0] += dq[0];
        q[1] += dq[1];
        q[2] += dq[2];
      }
      rawDeg = [q[0] * RAD2DEG, q[1] * RAD2DEG, q[2] * RAD2DEG];
    }

    const anglesDeg = [0, 0, 0];
    const clamped = [false, false, false];
    for (let i = 0; i < 3; i++) {
      const lim = js[i].limit;
      const v = clamp(rawDeg[i], -lim, lim);
      anglesDeg[i] = v;
      clamped[i] = Math.abs(rawDeg[i] - v) > 1e-3;
    }
    return { anglesDeg, clamped, relDeg };
  }

  function decodeFrame(v) {
    const id = v.getUint8(0);
    const triple = (at, get, scale = 1) =>
      [0, 1, 2].map(i => v[get](at + i * (get === "getInt16" ? 2 : 4), true) * scale);
    const f = at => triple(at, "getFloat32");
    const s = (at, k) => triple(at, "getInt16", k);
    const ms = at => v.getUint32(at, true);

    let type, deviceMs, euler, gyr, acc, quat;
    if (id === 0x91 && v.byteLength >= 76) {
      type = "HI91";
      deviceMs = ms(8);
      acc = f(12);
      gyr = f(24);
      euler = f(48);
      const q = [0, 1, 2, 3].map(i => v.getFloat32(60 + i * 4, true));
      const qNorm = q.every(Number.isFinite) ? Math.hypot(q[0], q[1], q[2], q[3]) : 0;
      if (qNorm > 0.5) {
        quat = [q[0] / qNorm, q[1] / qNorm, q[2] / qNorm, q[3] / qNorm];
      } else if (euler.every(Number.isFinite)) {
        quat = matToQuat(eulerZxyToMat(euler[0], euler[1], euler[2]));
      }
    } else if (id === 0x92 && v.byteLength >= 48) {
      type = "HI92";
      deviceMs = null;
      euler = triple(28, "getInt32", 0.001);
      gyr = s(10, 0.18 / Math.PI);
      acc = s(16, 0.0048828 / 9.80665);
      if (euler.every(Number.isFinite)) {
        quat = matToQuat(eulerZxyToMat(euler[0], euler[1], euler[2]));
      }
    } else if (id === 0x81 && v.byteLength >= 94) {
      type = "HI81";
      deviceMs = ms(90);
      euler = [
        v.getInt16(42, true) / 100,
        v.getInt16(44, true) / 100,
        v.getUint16(46, true) / 100,
      ];
      gyr = s(12, 0.18 / Math.PI);
      acc = s(18, 0.0048828 / 9.80665);
      if (euler.every(Number.isFinite)) {
        quat = matToQuat(eulerZxyToMat(euler[0], euler[1], euler[2]));
      }
    } else {
      return null;
    }

    if (
      !euler.every(Number.isFinite) ||
      !gyr.every(Number.isFinite) ||
      !acc.every(Number.isFinite) ||
      !quat ||
      !quat.every(Number.isFinite)
    ) {
      return null;
    }
    return { type, deviceMs, euler, gyr, acc, quat };
  }

  class Parser {
    constructor() {
      this.buffer = new Uint8Array();
      this.errors = 0;
    }
    push(chunk, emit) {
      const b = new Uint8Array(this.buffer.length + chunk.length);
      b.set(this.buffer);
      b.set(chunk, this.buffer.length);
      let i = 0;
      while (i + 6 <= b.length) {
        if (b[i] !== 90 || b[i + 1] !== 165) {
          i++;
          continue;
        }
        const n = b[i + 2] + 256 * b[i + 3];
        if (!n || n > 4096) {
          this.errors++;
          i++;
          continue;
        }
        const end = i + 6 + n;
        if (end > b.length) break;
        if (crc16(b.subarray(i, end)) !== b[i + 4] + 256 * b[i + 5]) {
          this.errors++;
          i++;
          continue;
        }
        const frame = decodeFrame(new DataView(b.buffer, b.byteOffset + i + 6, n));
        if (frame) emit(frame);
        else this.errors++;
        i = end;
      }
      this.buffer = b.slice(i);
    }
  }

  return {
    Parser,
    crc16,
    quatToMat,
    matToQuat,
    slerpQuat,
    eulerZxyToMat,
    eulerXyzToMat,
    matToEulerXyz,
    matMul,
    matT,
    rotAxis,
    rotRpy,
    so3Log,
    forwardWristRotation,
    relativeCadRotation,
    solveWristAngles,
    C_IMU_TO_CAD,
  };
});
