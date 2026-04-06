#!/bin/bash

# Verificar si estamos dentro de un contenedor
if [ ! -f /run/.containerenv ]; then
  echo "Error: No estás dentro de un contenedor de distrobox."
  echo "Por favor, crea y entra al contenedor primero usando:"
  echo "  distrobox assemble create --file distrobox.ini"
  echo "  distrobox enter manga-colorizer"
  exit 1
fi

echo "=> Instalando dependencias del sistema operativo base (Ubuntu)..."
# Ignoramos si falla el repo de nvidia al hacer apt-get update
sudo rm -f /etc/apt/sources.list.d/*nvidia*.list
sudo apt-get update
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y python3 python3-pip python3-venv git wget curl libgl1 libglib2.0-0

echo "=> Configurando el entorno virtual de Python..."
# Crear el entorno virtual si no existe
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi

# Activar el entorno virtual
source .venv/bin/activate

echo "=> Instalando dependencias de Python..."
# Actualizar pip
pip install --upgrade pip

# Instalar dependencias del backend
pip install -r Backend/requirements.txt

# Instalar PyTorch con soporte para CUDA
echo "=> Instalando PyTorch con soporte CUDA..."
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121

echo ""
echo "=================================================================="
echo "¡Configuración completada con éxito!"
echo "=================================================================="
echo "Para correr el backend, ejecuta los siguientes comandos siempre que"
echo "entres al distrobox (distrobox enter manga-colorizer):"
echo ""
echo "  source .venv/bin/activate"
echo "  cd Backend"
echo "  python3 app-stream.py"
echo "=================================================================="
