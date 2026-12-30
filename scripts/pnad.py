"""Calcula mediana e moda por idade com os microdados públicos da PNAD Contínua (IBGE).
Roda no GitHub Actions; só refaz a conta quando o IBGE publica um trimestre novo.
Não usa nenhum dado pessoal: o resultado é uma tabela para todas as idades."""
import io, json, re, sys, urllib.request, zipfile, datetime, os

BASE = 'https://ftp.ibge.gov.br/Trabalho_e_Rendimento/Pesquisa_Nacional_por_Amostra_de_Domicilios_continua/Trimestral/Microdados/'
SAIDA = os.environ.get('SAIDA', 'dados-idade.json')
VERSAO = 1
CAMPOS = ['UF', 'V1028', 'V2005', 'V2007', 'V2009', 'V3002', 'VD3004', 'VD4002', 'VD4009', 'VD4019', 'VD4031']
GRUPOS = {str(i): (i, i) for i in range(16, 41)}
GRUPOS.update({'18-24': (18, 24), '25-29': (25, 29), '30-39': (30, 39), '40-59': (40, 59)})
ESCOLA = {1: 'Sem instrução', 2: 'Fundamental incompleto', 3: 'Fundamental completo', 4: 'Médio incompleto', 5: 'Médio completo', 6: 'Superior incompleto', 7: 'Superior completo'}
CASA = {1: 'É responsável pela casa', 2: 'Mora com marido, esposa ou companheiro(a)', 3: 'Mora com marido, esposa ou companheiro(a)', 4: 'Filho(a) ou enteado(a) na casa', 5: 'Filho(a) ou enteado(a) na casa', 6: 'Filho(a) ou enteado(a) na casa'}
VINCULO = {1: 'Empresa privada com carteira', 2: 'Empresa privada sem carteira', 3: 'Doméstico com carteira', 4: 'Doméstico sem carteira', 5: 'Setor público com carteira', 6: 'Setor público sem carteira', 7: 'Servidor estatutário ou militar', 8: 'Empregador', 9: 'Empregador', 10: 'Conta própria', 11: 'Conta própria', 12: 'Ajuda na família sem salário'}

def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'rumo-pnad'}), timeout=600) as r:
        return r.read()

def links(url):
    return re.findall(r'href="([^"?][^"]*)"', baixar(url).decode('latin-1'))

def mais_recente():
    for ano in range(datetime.date.today().year, datetime.date.today().year - 3, -1):
        try:
            nomes = [n for n in links(f'{BASE}{ano}/') if re.match(r'PNADC_0\d%d.*\.zip$' % ano, n)]
        except Exception:
            continue
        if nomes:
            n = max(nomes)
            return ano, int(n[6:8]), n
    sys.exit('Nenhum arquivo do IBGE encontrado')

def posicoes(texto):
    p = {}
    for m in re.finditer(r'@0*(\d+)\s+(\w+)\s+\$?(\d+)\.', texto):
        p[m[2]] = (int(m[1]) - 1, int(m[1]) - 1 + int(m[3]))
    return p

def quantil(pares, q):
    """pares ordenados (valor, peso)"""
    alvo, soma = sum(p for _, p in pares) * q, 0
    for v, p in pares:
        soma += p
        if soma >= alvo:
            return v

class Cela:
    def __init__(s):
        s.n = s.nr = 0; s.peso = 0
        s.renda, s.horas, s.escola, s.casa, s.rotina, s.vinculo = {}, {}, {}, {}, {}, {}
    def soma(s, d, k, w):
        d[k] = d.get(k, 0) + w

def fatias(d, ordem=None):
    t = sum(d.values())
    l = sorted(d.items(), key=lambda x: -x[1])
    return [[k, round(v / t * 100, 1)] for k, v in l] if t else []

def resumo(c):
    r = {'n': c.n, 'nr': c.nr}
    if c.renda:
        o = sorted(c.renda.items()); tot = sum(c.renda.values())
        moda, pm = max(c.renda.items(), key=lambda x: x[1])
        faixas = {}
        for v, w in o:
            i = (v - 1) // 500
            faixas[i] = faixas.get(i, 0) + w
        f, pf = max(faixas.items(), key=lambda x: x[1])
        r['renda'] = {'mediana': quantil(o, .5), 'p25': quantil(o, .25), 'p75': quantil(o, .75), 'moda': moda, 'modaPct': round(pm / tot * 100, 1),
                      'faixa': [f * 500 + 1, (f + 1) * 500], 'faixaPct': round(pf / tot * 100, 1)}
    if c.horas:
        r['horas'] = {'mediana': quantil(sorted(c.horas.items()), .5), 'moda': max(c.horas, key=c.horas.get)}
    if c.escola:
        r['escola'] = {'mediana': ESCOLA[quantil(sorted(c.escola.items()), .5)], 'fatias': [[ESCOLA[k], p] for k, p in fatias(c.escola)]}
    for nome in ('casa', 'rotina', 'vinculo'):
        if getattr(c, nome):
            r[nome] = fatias(getattr(c, nome))
    return r

def calcular(linhas, pos):
    celas = {}
    for lin in linhas:
        def campo(k):
            a, b = pos[k]
            return lin[a:b].strip()
        idade = campo('V2009')
        if not idade:
            continue
        idade = int(idade)
        grupos = [g for g, (a, b) in GRUPOS.items() if a <= idade <= b]
        if not grupos:
            continue
        w = float(campo('V1028'))
        sexo = {'1': 'H', '2': 'M'}.get(campo('V2007'))
        ocupado = campo('VD4002') == '1'
        estuda = campo('V3002') == '1'
        renda = campo('VD4019'); horas = campo('VD4031'); escola = campo('VD3004'); casa = campo('V2005'); vinc = campo('VD4009')
        renda = int(float(renda)) if ocupado and renda else 0
        rotina = 'Trabalha e estuda' if ocupado and estuda else 'Só trabalha' if ocupado else 'Só estuda' if estuda else 'Não trabalha nem estuda'
        locais = ['BR'] + (['MG'] if campo('UF') == '31' else [])
        for loc in locais:
            for sx in ['T'] + ([sexo] if sexo else []):
                for g in grupos:
                    c = celas.get((loc, sx, g))
                    if c is None:
                        c = celas[(loc, sx, g)] = Cela()
                    c.n += 1
                    c.soma(c.rotina, rotina, w)
                    if casa:
                        c.soma(c.casa, CASA.get(int(casa), 'Outra situação'), w)
                    if escola:
                        c.soma(c.escola, int(escola), w)
                    if renda > 0:
                        c.nr += 1
                        c.soma(c.renda, renda, w)
                    if ocupado and horas:
                        c.soma(c.horas, int(horas), w)
                    if ocupado and vinc:
                        c.soma(c.vinculo, VINCULO.get(int(vinc), 'Outro'), w)
    tabela = {}
    for (loc, sx, g), c in celas.items():
        tabela.setdefault(loc, {}).setdefault(sx, {})[g] = resumo(c)
    return tabela

def main():
    ano, tri, nome = mais_recente()
    try:
        with open(SAIDA, encoding='utf-8') as f:
            atual = json.load(f)
        if atual.get('arquivo') == nome and atual.get('versao') == VERSAO:
            print('Sem trimestre novo:', nome); return
    except Exception:
        pass
    doc = sorted(n for n in links(BASE + 'Documentacao/') if n.startswith('Dicionario_e_input') and n.endswith('.zip'))[-1]
    with zipfile.ZipFile(io.BytesIO(baixar(BASE + 'Documentacao/' + doc))) as z:
        entrada = next(n for n in z.namelist() if re.search(r'input.*trimestral.*\.(txt|sas)$', n, re.I))
        pos = posicoes(z.read(entrada).decode('latin-1'))
    falta = [c for c in CAMPOS if c not in pos]
    if falta:
        sys.exit('Campos ausentes no dicionário: ' + ', '.join(falta))
    print('Baixando', nome)
    with zipfile.ZipFile(io.BytesIO(baixar(f'{BASE}{ano}/{nome}'))) as z:
        with z.open(z.namelist()[0]) as f:
            tabela = calcular(io.TextIOWrapper(f, encoding='latin-1'), pos)
    br = tabela['BR']['T']['18-24']
    # conferência: se isto falhar, o layout mudou e o arquivo antigo é mantido
    assert br['n'] > 5000 and 500 < br['renda']['mediana'] < 10000, br
    saida = {'versao': VERSAO, 'arquivo': nome, 'periodo': f'{tri}º trimestre de {ano}', 'gerado': datetime.date.today().isoformat(), 'dados': tabela}
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
    print('Pronto:', saida['periodo'], json.dumps(br['renda']))

if __name__ == '__main__':
    main()
