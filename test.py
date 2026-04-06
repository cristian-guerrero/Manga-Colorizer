import requests
import base64
import json
import io
import sys
import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
from PIL import Image

if len(sys.argv) < 3:
    print("Uso: python3 test.py <imagen_blanco_y_negro.jpg_o_png> <salida_colorizada.png>")
    sys.exit(1)

input_path = sys.argv[1]
output_path = sys.argv[2]

# URL del servidor backend
API_URL = "https://127.0.0.1:5000/colorize-image-data"
# Si arrancaste con --no-ssl, cambialo a http:
# API_URL = "http://127.0.0.1:5000/colorize-image-data"

print(f"[*] Cargando {input_path}...")
try:
    with open(input_path, "rb") as image_file:
        encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
except Exception as e:
    print(f"[!] Error leyendo la imagen: {e}")
    sys.exit(1)

payload = {
    "imgName": "test_image",
    "imgData": "data:image/png;base64," + encoded_string,
    "colorize": True,
    "upscale": True,
    "denoise": False
}

print(f"[*] ¡Enviando a procesar en la GPU a través del backend local... (esto puede tomar varios segundos)!")
try:
    # Usamos verify=False por si tu servidor usa un certificado SSL auto-firmado
    response = requests.post(API_URL, json=payload, verify=False)
except requests.exceptions.RequestException as e:
    print(f"[!] Imposible conectar al backend: {e}")
    print("[!] ¿El servidor de app-stream.py se está ejecutando?")
    sys.exit(1)

if response.status_code == 200:
    data = response.json()
    if 'colorImgData' in data:
        print("[+] ¡Procesamiento completado con éxito!")
        # Remover el prefijo si lo trae
        base64_result = data['colorImgData']
        if "," in base64_result:
            base64_result = base64_result.split(",", 1)[1]
        
        # Guardar a disco
        image_bytes = base64.b64decode(base64_result)
        image = Image.open(io.BytesIO(image_bytes))
        image.save(output_path)
        print(f"[+] ¡Imagen coloreada guardada magistralmente en: {output_path}!")
    else:
        print(f"[-] Ocurrió un error en el servidor: {data.get('msg', 'Error desconocido')}")
else:
    print(f"[-] Falló la petición: Status Code {response.status_code}")
