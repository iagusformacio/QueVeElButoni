#!/usr/bin/env python3
"""Audita referències a EV i serveis sense marcar serveis opcionals com a errors.

Ús: python3 eines/auditoria_contracte.py [--joc RUTA]
Codi 0 si no hi ha EV inexistents, serveis obligatoris sense registre o sons/pistes
sense implementació. Un servei absent només és acceptable si el codi el consulta
amb optional chaining/valor de reserva o el comprova abans d'usar-lo.
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import defaultdict
from pathlib import Path


def sense_comentaris(text: str) -> str:
    """Lleva comentaris JS preservant strings i salts de línia."""
    out: list[str] = []
    i = 0
    estat = "normal"
    quote = ""
    while i < len(text):
        c = text[i]
        n = text[i + 1] if i + 1 < len(text) else ""
        if estat == "linea":
            if c == "\n":
                out.append(c)
                estat = "normal"
            else:
                out.append(" ")
            i += 1
            continue
        if estat == "bloc":
            if c == "*" and n == "/":
                out.extend("  ")
                i += 2
                estat = "normal"
            else:
                out.append("\n" if c == "\n" else " ")
                i += 1
            continue
        if estat == "cadena":
            out.append(c)
            if c == "\\" and n:
                out.append(n)
                i += 2
                continue
            if c == quote:
                estat = "normal"
            i += 1
            continue
        if c in ("'", '"', '`'):
            quote = c
            estat = "cadena"
            out.append(c)
            i += 1
            continue
        if c == "/" and n == "/":
            out.extend("  ")
            i += 2
            estat = "linea"
            continue
        if c == "/" and n == "*":
            out.extend("  ")
            i += 2
            estat = "bloc"
            continue
        out.append(c)
        i += 1
    return "".join(out)


def bloc_exportat(text: str, nom: str) -> str:
    patró = re.compile(
        rf"export\s+const\s+{re.escape(nom)}\s*=\s*Object\.freeze\s*\(\s*\{{(.*?)\n\s*\}}\s*\)\s*;",
        re.S,
    )
    m = patró.search(text)
    if not m:
        return ""
    return m.group(1)


def llista_exportada(text: str, nom: str) -> set[str]:
    patró = re.compile(
        rf"export\s+const\s+{re.escape(nom)}\s*=\s*Object\.freeze\s*\(\s*\[(.*?)\]\s*\)\s*;",
        re.S,
    )
    m = patró.search(text)
    return set(re.findall(r"['\"]([^'\"]+)['\"]", m.group(1))) if m else set()


def servei_opcional(code: str, inici: int, final_paren: int) -> bool:
    """True només si el resultat opcional s'usa amb guard/fallback explícit."""
    post = code[final_paren + 1:final_paren + 90]
    if re.match(r"\s*(?:\?\.|\?\?|\|\|)", post):
        return True

    # Un servei usat directament com a condició, amb retorn explícit quan es
    # compleix, és un hook optatiu (p. ex. `if (svc) return;`). `throw` no compta:
    # en eixe cas l'absència és un error de configuració, no un fallback.
    abans = code[max(0, inici - 300):inici]
    if re.search(r"\bif\s*\([^)]*$", abans):
        fi_if = code.find(")", final_paren + 1)
        if fi_if >= 0:
            cos = code[fi_if + 1:fi_if + 80].lstrip()
            if re.match(r"return\b", cos):
                return True

    inici_linia = code.rfind("\n", 0, inici) + 1
    cap = min(len(code), inici + 700)
    davant = code[inici_linia:inici]
    assignacio = re.search(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*$", davant)
    if not assignacio:
        return False
    variable = re.escape(assignacio.group(1))
    resta = code[final_paren + 1:cap]
    # Optional chaining sobre la variable o ús només dins d'una branca si existeix.
    if re.search(rf"\b{variable}\s*\?\.", resta):
        return True
    if re.search(rf"\b{variable}\s*&&", resta):
        return True
    if re.search(rf"if\s*\(\s*{variable}\s*\)", resta):
        return True
    # Absència gestionada amb retorn/continue abans de qualsevol ús obligatori.
    guard = re.search(
        rf"if\s*\(\s*!\s*{variable}\s*\)\s*(?:\{{\s*(?:return|continue|break)\b|(?:return|continue|break)\b)",
        resta,
    )
    return bool(guard)


def servei_referencies(code: str, rel: str, registres: dict[str, set[str]], lectures: dict[str, list[tuple[str, bool]]]) -> None:
    patró = re.compile(
        r"\bserveis(?:\?\.|\.)\s*(registrar|obtenir|te|esperar)(?:\?\.)?\s*\(\s*(['\"])([^'\"]+)\2"
    )
    for m in patró.finditer(code):
        operacio, clau = m.group(1), m.group(3)
        if operacio == "registrar":
            registres[clau].add(rel)
            continue
        # La clau és un literal, de manera que la primera ')' següent tanca l'accés.
        tanca = code.find(")", m.end())
        opcional = servei_opcional(code, m.start(), tanca) if tanca >= 0 else False
        lectures[clau].append((rel, opcional))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--joc", type=Path, default=Path(__file__).resolve().parents[1], help="arrel del joc")
    args = parser.parse_args()
    root = args.joc.resolve()
    src = root / "src"
    fitxer_contracte = src / "nucli" / "contracte.js"
    try:
        text_contracte = fitxer_contracte.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"✗ No puc llegir el contracte: {exc}")
        return 1

    ev_bloc = bloc_exportat(text_contracte, "EV")
    evs = set(re.findall(r"^\s*([A-Z][A-Z0-9_]*)\s*:", ev_bloc, re.M))
    if not evs:
        print("✗ No he sabut llegir els EV del contracte")
        return 1
    sons = llista_exportada(text_contracte, "SO")
    pistes = llista_exportada(text_contracte, "MUSICA")

    usos_ev: dict[str, set[str]] = defaultdict(set)
    registres: dict[str, set[str]] = defaultdict(set)
    lectures: dict[str, list[tuple[str, bool]]] = defaultdict(list)
    fitxers = sorted(p for p in src.rglob("*.js") if ".orig" not in p.name)
    codis: dict[str, str] = {}
    for path in fitxers:
        rel = path.relative_to(src).as_posix()
        code = sense_comentaris(path.read_text(encoding="utf-8"))
        codis[rel] = code
        for nom in re.findall(r"\bEV\.([A-Z][A-Z0-9_]*)", code):
            usos_ev[nom].add(rel)
        servei_referencies(code, rel, registres, lectures)

    ev_faltes = sorted(k for k in usos_ev if k not in evs)
    ev_sense_us = sorted(evs - set(usos_ev))
    serveis_faltes: dict[str, list[str]] = {}
    serveis_opcionals: dict[str, list[str]] = {}
    for nom, usos in lectures.items():
        if nom in registres:
            continue
        obligatories = sorted({fitxer for fitxer, opcional in usos if not opcional})
        opcionals = sorted({fitxer for fitxer, opcional in usos if opcional})
        if obligatories:
            serveis_faltes[nom] = obligatories
        elif opcionals:
            serveis_opcionals[nom] = opcionals

    # El contracte de presentació també ha de coincidir amb les implementacions.
    efectes_code = codis.get("contingut/so/efectes.js", "")
    musica_code = codis.get("contingut/so/musica.js", "")
    receptes = set(re.findall(r"^\s{2}([a-z][a-z0-9_]*)\s*:", efectes_code, re.M))
    receptes |= set(re.findall(r"^\s{2}([a-z][a-z0-9_]*)\s*:\s*\{", efectes_code, re.M))
    pistes_m = re.search(
        r"\bconst\s+PISTES\s*=\s*Object\.freeze\s*\(\s*\{(.*?)\n\}\s*\)\s*;",
        musica_code,
        re.S,
    )
    pistes_bloc = pistes_m.group(1) if pistes_m else musica_code
    noms_pistes = set(re.findall(r"^\s{2}([a-z][a-z0-9_]*)\s*:", pistes_bloc, re.M))
    sons_sense_recepta = sorted(sons - receptes)
    pistes_sense_impl = sorted(pistes - noms_pistes)

    print(f"ESDEVENIMENTS · contracte {len(evs)} · referències {len(usos_ev)}")
    print(f"  {'✓' if not ev_faltes else '✗'} EV usats però no declarats: {len(ev_faltes)}")
    for nom in ev_faltes:
        print(f"      EV.{nom} <- {', '.join(sorted(usos_ev[nom]))}")
    print(f"  · declarats sense referència literal: {len(ev_sense_us)} {ev_sense_us or ''}")

    print(f"\nSERVEIS · registrats {len(registres)} · demanats {len(lectures)}")
    print(f"  {'✓' if not serveis_faltes else '✗'} demandes obligatòries sense registre: {len(serveis_faltes)}")
    for nom, llocs in sorted(serveis_faltes.items()):
        print(f"      {nom} <- {', '.join(llocs)}")
    print(f"  · no registrats però guardats/optatius: {len(serveis_opcionals)}")
    for nom, llocs in sorted(serveis_opcionals.items()):
        print(f"      {nom} (opcional) <- {', '.join(llocs)}")

    print(f"\nPRESENTACIÓ · sons {len(sons)} · pistes {len(pistes)}")
    print(f"  {'✓' if not sons_sense_recepta else '✗'} sons sense recepta: {len(sons_sense_recepta)} {sons_sense_recepta or ''}")
    print(f"  {'✓' if not pistes_sense_impl else '✗'} pistes sense implementació: {len(pistes_sense_impl)} {pistes_sense_impl or ''}")
    errors = ev_faltes or serveis_faltes or sons_sense_recepta or pistes_sense_impl
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
