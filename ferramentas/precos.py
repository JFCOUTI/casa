"""Baixa a pesquisa semanal de preços da ANP e grava precos.json, com a média de cada cidade."""
import io, json, re, sys, unicodedata, urllib.request
from datetime import date, datetime
import openpyxl

BASE = 'https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/'
PAGINA = BASE + 'levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas'
PROD = {'GASOLINA COMUM': 'G', 'GASOLINA ADITIVADA': 'GA', 'ETANOL HIDRATADO': 'E', 'OLEO DIESEL': 'D', 'OLEO DIESEL S10': 'DS'}
sa = lambda s: unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper().strip()


def baixa(u):
    r = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (precos semanais)'})
    with urllib.request.urlopen(r, timeout=60) as f:
        return f.read()


def ultimo(html):
    ls = re.findall(r'https://www\.gov\.br/[^"\s]*?resumo_semanal_lpc_(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)[^"\s]*?\.xlsx', html)
    us = re.findall(r'https://www\.gov\.br/[^"\s]*?resumo_semanal_lpc_[^"\s]*?\.xlsx', html)
    if not us:
        sys.exit('A página da ANP não traz a planilha semanal.')
    return max(zip([f for _, f in ls] or [''] * len(us), us))[1]


def dia(v):
    if isinstance(v, (datetime, date)):
        return v.strftime('%Y-%m-%d')
    return datetime.strptime(str(v)[:10], '%d/%m/%Y').strftime('%Y-%m-%d')


def le(dados):
    wb = openpyxl.load_workbook(io.BytesIO(dados), read_only=True, data_only=True)
    aba = next(s for s in wb.sheetnames if sa(s).startswith('MUNICIP'))
    col, p, de, ate = None, {}, '9', ''
    for l in wb[aba].iter_rows(values_only=True):
        if col is None:
            t = [sa(c) for c in l]
            if 'PRODUTO' in t and 'MUNICIPIO' in t:
                acha = lambda *x: next(i for i, c in enumerate(t) if all(y in c for y in x))
                col = dict(de=acha('DATA INICIAL'), ate=acha('DATA FINAL'), uf=acha('ESTADO'), cid=acha('MUNICIPIO'), pr=acha('PRODUTO'), n=acha('POSTOS'),
                           med=acha('MEDIO', 'REVENDA'), mi=acha('MINIMO', 'REVENDA'), ma=acha('MAXIMO', 'REVENDA'))
            continue
        k = PROD.get(sa(l[col['pr']]))
        v = [l[col[c]] for c in ('med', 'mi', 'ma')]
        if not k or not all(isinstance(x, (int, float)) and 1 < x < 50 for x in v):
            continue
        de, ate = min(de, dia(l[col['de']])), max(ate, dia(l[col['ate']]))
        p.setdefault(str(l[col['uf']]).strip(), {}).setdefault(str(l[col['cid']]).strip(), {})[k] = [round(x, 2) for x in v] + [int(l[col['n']])]
    if sum(map(len, p.values())) < 100:
        sys.exit('Planilha com poucas cidades: mantenho o preço anterior.')
    return {'de': de, 'ate': ate, 'fonte': 'ANP', 'p': p}


if __name__ == '__main__':
    u = ultimo(baixa(PAGINA).decode('utf-8', 'ignore'))
    novo = le(baixa(u))
    json.dump(novo, open('precos.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    print(u, novo['de'], novo['ate'], sum(map(len, novo['p'].values())), 'cidades')
