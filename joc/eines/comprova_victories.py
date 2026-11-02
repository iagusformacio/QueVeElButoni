#!/usr/bin/env python3
"""Comprova que les condicions de victòria dels nivells arriben al codi.

Ús: python3 eines/comprova_victories.py [--joc RUTA] [--strict-index]
Per defecte, els pobles de l'índex sense fitxer encara no són nivells implementats i
s'informen com a pendents, no com a falsos errors. --strict-index els tracta com a
fallada (útil quan s'afija un nivell que ja s'ha promés al paquet).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Callable


class Auditoria:
    def __init__(self) -> None:
        self.correctes = 0
        self.fallades = 0

    def comprova(self, nom: str, condicio: bool, detall: str = "") -> None:
        if condicio:
            self.correctes += 1
            print(f"  ✓ {nom}")
        else:
            self.fallades += 1
            print(f"  ✗ {nom}" + (f" — {detall}" if detall else ""))


def llig_json(path: Path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def conté(text: str, *fragments: str) -> bool:
    return all(fragment in text for fragment in fragments)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--joc", type=Path, default=Path(__file__).resolve().parents[1], help="arrel del joc")
    parser.add_argument("--strict-index", action="store_true", help="falla si l'índex anuncia fitxers absents")
    args = parser.parse_args()
    root = args.joc.resolve()
    data = root / "dades"
    src = root / "src"
    qa = root / "proves"
    aud = Auditoria()

    try:
        micalet = llig_json(data / "nivell1.json")
        morella = llig_json(data / "nivells" / "morella.json")
        peniscola = llig_json(data / "nivells" / "peniscola.json")
        index = llig_json(data / "nivells" / "index.json")
        textos = llig_json(data / "textos_va.json")
        final = (src / "jugabilitat" / "final.js").read_text(encoding="utf-8")
        onades = (src / "jugabilitat" / "onades.js").read_text(encoding="utf-8")
        victoria = (src / "jugabilitat" / "victoria_onades.js").read_text(encoding="utf-8")
        b14 = (src / "jugabilitat" / "b14_final.js").read_text(encoding="utf-8")
        llista_joc = (src / "jugabilitat" / "index.js").read_text(encoding="utf-8")
        final_ui = (src / "contingut" / "ui" / "final.js").read_text(encoding="utf-8")
        proves_b14 = (qa / "b14_peniscola.prova.mjs").read_text(encoding="utf-8")
    except (OSError, json.JSONDecodeError) as exc:
        print(f"✗ No puc llegir les dades o el codi de victòria: {exc}")
        return 1

    # Les tres variants implementades han de ser identificables i portar una regla.
    aud.comprova("Micalet: id i regla de victòria reconeguts",
                 micalet.get("id") == "nivell1" and micalet.get("victoria", {}).get("derrotar") == "fallera_embutida")
    aud.comprova("Morella: id i nombre d'onades vàlids",
                 morella.get("id") == "morella" and isinstance(morella.get("victoria", {}).get("onades"), int)
                 and morella["victoria"]["onades"] > 0)
    aud.comprova("Peníscola: id, onades i mínim de caramels vàlids",
                 peniscola.get("id") == "peniscola"
                 and isinstance(peniscola.get("victoria", {}).get("onades"), int)
                 and peniscola.get("victoria", {}).get("caramelsMinim", 0) > 0)

    # Micalet: la Fallera activa el final, i l'espera de mitjanit ve de l'equilibri.
    aud.comprova("Micalet: final.victoria comprova la Fallera derrotada",
                 "jugabilitat.falleraDerrotada" in final and "victoria(motiu" in final)
    aud.comprova("Micalet: el calendari no resol abans de mitjanit",
                 "_comprovarMitjanit()" in onades and "HORA_MITJANIT" in onades
                 and "falleraDerrotada" in onades)
    aud.comprova("Micalet: la pista Cremà es conserva com a excepció explícita",
                 "idNivell === 'nivell1' ? 'crema' : 'festa'" in final)
    aud.comprova("Micalet: la interfície final consumeix el resultat de victòria",
                 "dades.resultat === 'victoria'" in final_ui and "fi.victoria" in final_ui)

    # Morella: la regla onades es llig del JSON, i el final espera que la cua estiga buida.
    aud.comprova("Morella: el codi llig victoria.onades",
                 "nivell?.victoria?.onades" in victoria and "totalOnades" in victoria)
    aud.comprova("Morella: el mòdul per onades està connectat a la jugabilitat",
                 "victoriaOnades" in llista_joc and "victoriaOnades," in llista_joc)
    aud.comprova("Morella: la victòria espera una onada final i cap invasor viu",
                 "this._ultima < this.total" in victoria and "invasorsVius() > 0" in victoria)
    aud.comprova("Morella: la Perola dempeus és condició de victòria",
                 "perolaDempeus()" in victoria and "if (!this.perolaDempeus())" in victoria)
    aud.comprova("Morella: el criteri de neteja té una espera de joc positiva",
                 "SEGONS_NETEJA = 2" in victoria and "this._buit < this.segonsNeteja" in victoria)
    aud.comprova("Morella: el JSON declara tres onades i el text de victòria propi",
                 morella.get("victoria", {}).get("onades") == 3
                 and bool(textos.get("nivell.morella.victoria")))

    # Peníscola: `victoria.caramelsMinim` és un override consumit, pas a pas.
    aud.comprova("Peníscola: el final B14 s'inicialitza només per a este nivell",
                 "ctx.dades?.nivell?.id !== 'peniscola'" in b14
                 and "b14Final" in llista_joc)
    aud.comprova("Peníscola: B14 llig victoria.caramelsMinim del nivell",
                 "ctx.dades.nivell?.victoria?.caramelsMinim" in b14)
    aud.comprova("Peníscola: l'equilibri queda com a reserva del mínim",
                 "c.caramelsMinimVictoria" in b14 and "caramelsMinim:" in b14)
    aud.comprova("Peníscola: potVictory gasta el mínim configurat i comprova onades/neteja",
                 "this.saldo >= this.cfg.caramelsMinim" in b14
                 and "this._totesOnadesNetes()" in b14 and "this._neteja >= this.cfg.segonsNeteja" in b14)
    aud.comprova("Peníscola: el paquet de proves exercita la victòria B14",
                 "victòria exigeix 3 onades netes" in proves_b14 and "caramelsMinim" in b14)
    aud.comprova("Peníscola: hi ha títol i cos propis per a la pantalla de victòria",
                 bool(textos.get("nivell.peniscola.victoria.titol"))
                 and bool(textos.get("nivell.peniscola.victoria"))
                 and "nivell.${id}.${sufix}" in final_ui)

    # Índex: només es marquen com a pendents els pobles que encara no tenen JSON.
    pendents = []
    for entrada in index.get("nivells", []):
        fitxer = entrada.get("fitxer")
        if not fitxer:
            continue
        path = data / fitxer
        if path.is_file():
            try:
                d = llig_json(path)
                aud.comprova(f"Índex: {entrada.get('id')} apunta al seu JSON",
                             d.get("id") == entrada.get("id"), str(path))
            except (OSError, json.JSONDecodeError):
                aud.comprova(f"Índex: {entrada.get('id')} apunta a JSON vàlid", False, str(path))
        else:
            pendents.append(entrada.get("id", fitxer))
    if pendents:
        marca = "✗" if args.strict_index else "·"
        print(f"{marca} Nivells encara sense fitxer (no implementats): {', '.join(pendents)}")
        if args.strict_index:
            aud.fallades += len(pendents)

    print(f"\n{aud.correctes}/{aud.correctes + aud.fallades} comprovacions correctes")
    return 1 if aud.fallades else 0


if __name__ == "__main__":
    sys.exit(main())
