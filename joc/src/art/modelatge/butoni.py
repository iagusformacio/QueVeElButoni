"""Genera les formes del Butoni amb Blender en segon pla.

Des de l'arrel del repositori, executeu
blender -b --factory-startup --python joc/src/art/modelatge/butoni.py
Els perfils estan en mil·límetres locals de cada os, amb Y vertical.
"""
import bpy
import bmesh
import base64
import math
import struct
from pathlib import Path

destinacio = Path(__file__).resolve().parents[1] / 'criatures' / 'butoni.js'
peces = {}
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()


def esculpir(nom, perfils, costats=8, plec=None):
    """Gàbia de seccions el·líptiques amb subdivisió Catmull-Clark."""
    punts, cares = [], []
    for fila, (y, x, z, amplada, fons) in enumerate(perfils):
        for i in range(costats):
            angle = 2 * math.pi * i / costats
            u, v = math.sin(angle), math.cos(angle)
            punt = (x + amplada * u, y, z + fons * v)
            punts.append(plec(*punt, u, v) if plec else punt)
            if fila:
                a = (fila - 1) * costats + i
                b = (fila - 1) * costats + (i + 1) % costats
                cares.append((a, b, b + costats, a + costats))
    cares.extend([tuple(reversed(range(costats))), tuple(range(len(punts)-costats, len(punts)))])
    malla = bpy.data.meshes.new(nom)
    malla.from_pydata([(x, -z, y) for x, y, z in punts], [], cares)
    obj = bpy.data.objects.new(nom, malla)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    suavitzat = obj.modifiers.new('Volum', 'SUBSURF')
    suavitzat.levels = 1
    bpy.ops.object.modifier_apply(modifier=suavitzat.name)
    # Retallem les cares quasi planes, conservant més detall als plecs.
    reduccio = obj.modifiers.new('Simplificació', 'DECIMATE')
    reduccio.ratio = {'cap': 0.62, 'cos': 0.55, 'orella': 0.52, 'banya': 0.45,
                      'espardenya': 0.68}.get(nom, 0.46)
    bpy.ops.object.modifier_apply(modifier=reduccio.name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    # Les coordenades es guarden en dècimes de mil·límetre i es descodifiquen una vegada.
    dades = bytearray(struct.pack('<H', len(obj.data.vertices)))
    for p in obj.data.vertices:
        x, y, z = p.co
        dades.extend(struct.pack('<3h', round(10*x), round(10*z), round(-10*y)))
    for cara in obj.data.polygons:
        dades.extend(struct.pack('<3H', *cara.vertices))
    peces[nom] = base64.b64encode(dades).decode('ascii')
    print(nom, len(obj.data.polygons))


def galtes(x, y, z, u, v):
    if v > 0:
        orbita = math.exp(-((abs(x)-29)/19)**2 - ((y-54)/18)**2)
        z -= orbita * 10
        y += 6 * u*u * math.exp(-((y-10)/22)**2)
    return x, y, z


def orella(x, y, z, u, v):
    # La vora es plega cap avant i deixa la petxina còncava.
    return x, y, z + 15*u*u - 5*max(v, 0)


esculpir('cap', [(-10,0,15,21,24), (-4,0,14,46,46), (15,0,10,68,60),
    (35,0,5,75,64), (56,0,1,73,65), (77,0,-1,68,66), (98,0,-3,52,48),
    (111,0,-4,23,23)], 16, galtes)
esculpir('cos', [(-28,0,5,35,34), (-14,0,3,65,56), (12,0,5,78,74),
    (46,0,4,80,81), (79,0,2,68,70), (102,0,0,64,61), (131,0,1,39,42),
    (141,0,1,25,26)], 12)
esculpir('orella', [(-76,44,12,4,3), (-67,43,11,15,6), (-44,36,9,23,11),
    (-17,25,4,21,12), (9,12,-2,16,12), (24,-1,-5,9,8)], 10, orella)
esculpir('brac', [(-66,12,8,11,10), (-50,14,8,21,18), (-23,9,5,21,21),
    (3,-4,0,27,25), (21,-18,-3,18,16)], 7)
esculpir('avantbrac', [(-77,0,15,16,12), (-67,2,13,28,21), (-49,4,7,24,22),
    (-31,3,6,19,17), (-8,0,2,22,20), (12,-1,0,14,14)], 8)
esculpir('espardenya', [(-62,0,18,28,45), (-56,0,21,32,49), (-42,0,24,28,43),
    (-37,0,15,23,35), (-35,0,0,18,19)], 9)
esculpir('banya', [(82,32,1,14,16), (92,41,3,17,17), (106,50,5,14,14),
    (120,53,10,9,10), (131,49,15,5,5), (136,44,19,0.6,0.6)], 8)

# Integració síncrona dins del mòdul existent per a la memòria cau fora de línia.
inici, fi = '// Inici de les malles de Blender', '// Fi de les malles de Blender'
text = destinacio.read_text(encoding='utf-8')
if text.count(inici) != 1 or text.count(fi) != 1 or text.index(inici) >= text.index(fi):
    raise ValueError('No es troba el bloc de malles del Butoni')
bloc = ['const MALLES = {']
for nom, dades in peces.items():
    bloc.append(f"  {nom}: '{dades}',")
bloc.append('};')
destinacio.write_text(text.split(inici)[0] + inici + '\n' + '\n'.join(bloc) +
                      '\n' + fi + text.split(fi)[1], encoding='utf-8')
