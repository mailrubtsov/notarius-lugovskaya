"""Compare visible prose with two local reference corpora. No external API or upload."""
import argparse
import re
from collections import Counter
from pathlib import Path
from bs4 import BeautifulSoup

PROJECT = Path(__file__).resolve().parents[1]
def normalize(text):
    return re.findall('[а-яa-z0-9]+',text.lower().replace('ё','е'))

def shingles(text,n):
    words=normalize(text)
    return {' '.join(words[i:i+n]) for i in range(len(words)-n+1)}

def reference(path,n,original):
    result=set()
    files=list(path.glob('*.html')) if original else list(path.rglob('index.html'))
    count=0
    for page in files:
        dom=BeautifulSoup(page.read_text(),'html.parser')
        if not dom.main or (original and 'xn----7sbbf7a2ahrkgo6c' not in str(dom.head)): continue
        result.update(shingles(dom.main.get_text(' ',strip=True),n))
        count+=1
    assert count>0,'Missing comparison corpus'
    print(path.name,count,'pages')
    return result

def paragraphs():
    for path in (PROJECT/'04').rglob('index.html'):
        main=BeautifulSoup(path.read_text(),'html.parser').main
        for el in main.select('p,figcaption,.guide-check label'):
            yield ' '.join(el.stripped_strings)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('reference',type=Path)
    args.add_argument('old_website',type=Path)
    args.add_argument('--size',type=int,default=10)
    cfg=args.parse_args()
    n=cfg.size
    corpora=[reference(cfg.reference,n,False),reference(cfg.old_website,n,True)]
    texts=set(paragraphs())
    samples={p:shingles(p,n) for p in texts if len(normalize(p))>=n}
    print('Distinct paragraphs with at least',n,'words:',len(samples))
    for ref in corpora:
        found=sorted(p for p,chunks in samples.items() if chunks&ref)
        print('Matches:',len(found))
        for p in found: print(p[:90])
