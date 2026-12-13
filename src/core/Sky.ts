import {
  BackSide,
  Color,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
} from 'three';

const vert = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const frag = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 sunDir;
  uniform vec3 zenith;
  uniform vec3 horizon;
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    float h = dir.y;
    vec3 col = mix(horizon, zenith, smoothstep(0.02, 0.62, h));
    col = mix(horizon * vec3(0.9, 0.94, 0.9), col, smoothstep(-0.08, 0.18, h));
    float sun = pow(max(dot(dir, sunDir), 0.0), 900.0);
    col += vec3(1.0, 0.95, 0.85) * sun;
    float cloud = sin(dir.x * 9.0 + dir.z * 4.0) * sin(dir.z * 7.0 - dir.x * 3.0);
    cloud = smoothstep(0.25, 0.85, cloud * 0.5 + 0.5);
    col = mix(col, vec3(0.93, 0.96, 0.99), cloud * smoothstep(0.02, 0.28, h) * 0.62);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function installSky(scene: Scene, renderer: WebGLRenderer): { follow: (x: number, y: number, z: number) => void } {
  const sunDir = new Vector3(-0.45, 0.62, 0.42).normalize();
  const mat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      sunDir: { value: sunDir },
      zenith: { value: new Color('#2d74c4') },
      horizon: { value: new Color('#d5e0ea') },
    },
    vertexShader: vert,
    fragmentShader: frag,
  });
  const sky = new Mesh(new SphereGeometry(6800, 28, 18), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  const pmrem = new PMREMGenerator(renderer);
  const envScene = new Scene();
  const envSky = new Mesh(new SphereGeometry(20, 24, 16), mat);
  envScene.add(envSky);
  const env = pmrem.fromScene(envScene, 0.04);
  scene.environment = env.texture;
  pmrem.dispose();

  return {
    follow(x, y, z) {
      sky.position.set(x, y, z);
    },
  };
}
