# IA de profundidade

`profundidade.onnx` — Depth Anything V2 **Small** (licença Apache-2.0), exportado em ONNX por fabio-sim/Depth-Anything-ONNX (v2.0.0) e quantizado para UInt8 (99 MB → 27 MB; correlação 0,9975 com o original).

Roda no navegador do restaurante com onnxruntime-web 1.20.1 (WASM, 1 thread). Entrada 1×3×518×518 (normalização ImageNet), saída 1×518×518 (profundidade inversa relativa).
Usado em `painel/estudio3d.js` → `modeloComIA()` para gerar o prato 3D com volume a partir de uma foto de cima.
