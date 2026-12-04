# Cardápio 3D

Cardápio digital com pratos em 360°, modelo 3D e realidade aumentada ("Ver na minha mesa", em tamanho real).

- `index.html` — cardápio (cliente) e painel (dono), por enquanto com dados de exemplo
- `giro/<prato>/` — quadros do giro 360° manual (tirados de um vídeo do prato girando)
- `models/<prato>.glb` — modelo 3D em metros, usado no 3D e na realidade aumentada
- `fotos/` — fotos dos pratos
- `ferramentas/glb_ar.py` — gera o GLB com textura real a partir da foto de cima do prato
