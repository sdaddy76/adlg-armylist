import re
Y=r"(?:l['’]\s?)?(\d{2,4})(\s*[ad]\.\s?C\.?)?"
# (regex sulla parte finale, tipo)
P=[(r"(?:a partire dal|a partire dall|dal|dall)\s?",'from'),(r"(?:prima del|prima dell|pre)\s?",'before'),(r"(?:dopo il|dopo l|dopo|post)\s?",'after'),(r"(?:fino al|fino all|fino)\s?",'until'),(r"(?:nel|nell)\s?",'in')]
def parse_date(t):
    t=t.strip()
    for a,k in P:
        m=re.fullmatch(a+r"['’]?"+Y,t,flags=re.I)
        if m: return (k,m[1],None,(m[2] or '').strip())
    m=re.fullmatch(r"(?:dal|dall['’]|da)?\s*"+Y+r"\s*(?:-|–|al|all['’])\s*"+Y,t,flags=re.I)
    if m: return ('range',m[1],m[3],(m[4] or m[2] or '').strip())
    return None
def era(e,l):
    e=e.replace(' ','').rstrip('.')
    if not e: return ''
    bc=e.startswith('a'); return ' '+{'fr':('av. J.-C.','apr. J.-C.'),'es':('a. C.','d. C.'),'de':('v. Chr.','n. Chr.')}[l][0 if bc else 1]
def date(d,l):
    k,a,b,e=d; e=era(e,l)
    if l=='fr': s={'from':f'à partir de {a}','before':f'avant {a}','after':f'après {a}','until':f"jusqu'en {a}",'in':f'en {a}','range':f'{a}-{b}'}[k]
    if l=='es':
        el=lambda w: f'{w} {a}'
        s={'from':f'desde {a}','before':f'antes de {a}','after':f'después de {a}','until':f'hasta {a}','in':f'en {a}','range':f'{a}-{b}'}[k]
    if l=='de': s={'from':f'ab {a}','before':f'vor {a}','after':f'nach {a}','until':f'bis {a}','in':f'{a}','range':f'{a}–{b}'}[k]
    return s+e
def split(l):
    """-> (base, prefisso data, suffisso data, parentesi)"""
    d=parse_date(l)
    if d: return '',d,None,False
    m=re.fullmatch(r"(.+?)\s*\(([^()]*)\)",l)
    if m:
        d=parse_date(m[2])
        if d: return m[1],None,d,True
    m=re.match(r"^((?:a partire |dal|dall|dopo|prima)[^,]*?),\s*(.+)$",l,flags=re.I)
    if m:
        d=parse_date(m[1])
        if d: return m[2][0].upper()+m[2][1:],d,None,False
    m=re.match(r"^(.+?),?\s+((?:a partire dal|dopo |prima del|fino al|pre |dal )[^()]*)$",l,flags=re.I)
    if m:
        d=parse_date(m[2])
        if d: return m[1],None,d,False
    d=parse_date(l)
    if d: return '',d,None,False
    return l,None,None,False
