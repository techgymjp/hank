// vendor/three.slim.js の元。使うものだけを書き出して軽くする（作り方は README）
export { Scene, PerspectiveCamera, WebGLRenderer, Mesh, Group, BufferAttribute, LatheGeometry, SphereGeometry,
  CylinderGeometry, PlaneGeometry, BoxGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture,
  HemisphereLight, DirectionalLight, Color, Vector2, Vector3, SRGBColorSpace } from 'three';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
