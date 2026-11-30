#!/usr/bin/env python3
"""
Genera la imagen de vista previa (Open Graph) y los iconos de la app a partir
del poster de la cedula.

Por que existe este script
--------------------------
Facebook guarda la vista previa de un enlace por URL y puede tardar dias en
refrescarla. Cambiar solo el parametro ?v= no basta: la URL del HTML es la
misma, asi que Facebook sigue sirviendo la tarjeta vieja. La solucion que no
depende de su cache es cambiar el NOMBRE del archivo de imagen, de modo que la
etiqueta og:image apunte a una URL que Facebook nunca ha visto.

Uso:  python3 scripts/make-share-v2.py <ruta-del-poster>
Salida: public/og-tramites-2026.png  (1200x630)
        public/app-icon-192.png, app-icon-512.png, app-icon-1024.png
        public/app-icon-maskable-192.png, app-icon-maskable-512.png
        public/app-touch-icon.png (180x180)
        public/app-favicon-32.png, app-favicon-16.png
"""
import os
import sys

from PIL import Image, ImageFilter

AQUI = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(AQUI, '..', 'public')

ANCHO, ALTO = 1200, 630


def fondo_desenfocado(poster, ancho, alto):
    """El poster estirado a cubrir el lienzo, desenfocado y oscurecido.

    Sirve para que los lados no queden en blanco plano: el lienzo se ve como
    una continuacion de la propia imagen, sin inventar nada nuevo.
    """
    escala = max(ancho / poster.width, alto / poster.height)
    grande = poster.resize(
        (max(1, int(poster.width * escala)), max(1, int(poster.height * escala))),
        Image.LANCZOS,
    )
    izq = (grande.width - ancho) // 2
    arr = (grande.height - alto) // 2
    recorte = grande.crop((izq, arr, izq + ancho, arr + alto))
    recorte = recorte.filter(ImageFilter.GaussianBlur(radius=28))
    # Oscurecer un poco para que el poster de delante resalte.
    velo = Image.new('RGB', (ancho, alto), (12, 20, 40))
    return Image.blend(recorte.convert('RGB'), velo, 0.42)


def hacer_og(poster, destino):
    lienzo = fondo_desenfocado(poster, ANCHO, ALTO)
    # El poster entero, a la altura del lienzo menos un margen, centrado.
    margen = 18
    alto_post = ALTO - margen * 2
    ancho_post = int(poster.width * (alto_post / poster.height))
    frente = poster.resize((ancho_post, alto_post), Image.LANCZOS)
    x = (ANCHO - ancho_post) // 2
    lienzo.paste(frente, (x, margen))
    lienzo.save(destino, 'PNG', optimize=True)
    return lienzo.size


def recorte_cuadrado(poster, ocupacion=1.0):
    """Recorte cuadrado del poster, centrado en el bloque titulo + cedula.

    El poster es vertical (1034x1520). El cuadrado se toma desde arriba, que es
    donde estan el titulo y la cedula; el pie con la cinta de la bandera queda
    fuera porque a 60 px no se lee y solo roba espacio.
    """
    lado = int(poster.width * ocupacion)
    lado = min(lado, poster.height)
    x = (poster.width - lado) // 2
    # Centrado un poco por encima del medio: el titulo y la cedula pesan mas.
    y = int((poster.height - lado) * 0.30)
    y = max(0, min(y, poster.height - lado))
    return poster.crop((x, y, x + lado, y + lado))


def hacer_icono(poster, lado, destino, ocupacion=1.0, fondo=None):
    cuadro = recorte_cuadrado(poster, ocupacion)
    icono = cuadro.resize((lado, lado), Image.LANCZOS)
    if fondo is not None:
        base = Image.new('RGB', (lado, lado), fondo)
        base.paste(icono, (0, 0))
        icono = base
    icono.save(destino, 'PNG', optimize=True)
    return icono.size


def main():
    if len(sys.argv) < 2:
        print('uso: make-share-v2.py <poster.png>')
        return 1
    poster = Image.open(sys.argv[1]).convert('RGB')
    print('poster', poster.size)

    print('og', hacer_og(poster, os.path.join(PUBLIC, 'og-tramites-2026.png')))

    for lado in (192, 512, 1024):
        print('icono', lado, hacer_icono(
            poster, lado, os.path.join(PUBLIC, 'app-icon-%d.png' % lado)))

    # Maskable: Android recorta en circulo, asi que el contenido va al 78 %
    # dentro de un fondo del mismo tono, para que nada importante se pierda.
    for lado in (192, 512):
        print('maskable', lado, hacer_icono(
            poster, lado,
            os.path.join(PUBLIC, 'app-icon-maskable-%d.png' % lado),
            ocupacion=0.78, fondo=(255, 255, 255)))

    print('touch', hacer_icono(
        poster, 180, os.path.join(PUBLIC, 'app-touch-icon.png')))
    for lado in (32, 16):
        print('favicon', lado, hacer_icono(
            poster, lado, os.path.join(PUBLIC, 'app-favicon-%d.png' % lado)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
