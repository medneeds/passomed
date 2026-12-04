import subprocess,re,json,sys,html
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D=ROOT+'/public/documents/tomografias/'
def words(f,page=1):
    out=subprocess.run(['pdftotext','-f',str(page),'-l',str(page),'-bbox',D+f,'-'],capture_output=True,text=True).stdout
    W=[]
    for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>',out):
        W.append((float(m[1]),float(m[2]),float(m[3]),float(m[4]),html.unescape(m[5])))
    pw=float(re.search(r'<page width="([\d.]+)"',out)[1])
    return W,pw
def find(W,text,nth=0):
    c=[w for w in W if w[4]==text]
    return c[nth] if len(c)>nth else None
def spot(W,pw,label,nxt=None,margin=40,dy=0,gap=4,rightlabel=None):
    w=find(W,label)
    if not w: return None
    x=w[2]+gap; base=round(w[3]-dy- (w[3]-w[1])*0.18,1)
    right=pw-margin
    if rightlabel:
        r=[n for n in W if n[4]==rightlabel]
        if r and r[0][0]>w[2]: right=r[0][0]-8
    if nxt:
        # next label on the same line
        cands=[n for n in W if n[4]==nxt and abs(n[1]-w[1])<4 and n[0]>w[2]]
        if cands: right=cands[0][0]-6
    return {"page":0,"x":round(x,1),"y":base,"maxWidth":round(right-x,1)}
layout={}
Q=['abdome-pelve','angios','cabeca-e-pescoco','cardiovascular','coluna','cranio','membros','torax']
for q in Q:
    f=f'questionario-{q}.pdf'; W,pw=words(f)
    fields={
     'nome':spot(W,pw,'Nome:',rightlabel='Peso:'),
     'nascimento':spot(W,pw,'Nascimento:','Idade:'),
     'idade':spot(W,pw,'Idade:','Sexo:'),
     'sexo':spot(W,pw,'Sexo:',rightlabel='Peso:'),
     'dataProcedimento':spot(W,pw,'procedimento:'),
     'peso':spot(W,pw,'Peso:','Altura:'),
     'convenio':spot(W,pw,'Convênio:',rightlabel='Peso:'),
     'atendimento':spot(W,pw,'Atendimento:','Leito:'),
     'leito':spot(W,pw,'Leito:','Prontuário:'),
     'prontuario':spot(W,pw,'Prontuário:',rightlabel='Peso:'),
    }
    # motivo: linhas sublinhadas logo abaixo de "1. Por que"
    lines=sorted({round(w[3],1) for w in W if set(w[4])=={'_'} and len(w[4])>40})
    por=[w for w in W if w[4]=='Por']
    if por:
        below=[y for y in lines if y>por[0][3]]
        run=[below[0]]
        for y in below[1:]:
            if y-run[-1]<18: run.append(y)
            else: break
        run=run[:4]
        u=[w for w in W if set(w[4])=={'_'} and len(w[4])>40 and round(w[3],1)==run[0]][0]
        fields['motivo']={"page":0,"x":round(u[0]+2,1),"y":round(run[0]-3,1),"maxWidth":round(u[2]-u[0]-4,1),"lineHeight":round((run[-1]-run[0])/(len(run)-1),2) if len(run)>1 else 13,"maxLines":len(run)}
    missing=[k for k,v in fields.items() if not v]
    layout['q_'+q.replace('-','_')]={"file":f,"size":9,"fields":{k:v for k,v in fields.items() if v}}
    print(q,'faltando',missing, fields.get('nome'), fields.get('motivo'))
W,pw=words('termo-consentimento-tc.pdf')
p=find(W,'PACIENTE:'); n=find(W,'NASCIMENTO:')
print('termo',p,n,pw)
nm=find(W,'NOME')
layout['termo_tc']={"file":'termo-consentimento-tc.pdf',"size":10,"fields":{'nome':{"page":0,"x":round(nm[0]+2,1),"y":round(p[3]+14,1),"maxWidth":round(pw-34-nm[0],1)}}}
W,pw=words('ficha-acompanhamento-tc.pdf')
p=find(W,'PACIENTE:'); n=find(W,'NASCIMENTO:'); d=[w for w in W if w[4]=='DATA' and abs(w[1]-p[1])<4]
print('ficha',p,n,d,pw)
layout['ficha_tc']={"file":'ficha-acompanhamento-tc.pdf',"size":9,"fields":{'nome':{"page":0,"x":round(p[2]+4,1),"y":round(p[3]-1.5,1),"maxWidth":round(d[0][0]-10-p[2],1)},'nascimento':{"page":0,"x":round(n[2]+4,1),"y":round(n[3]-1.5,1),"maxWidth":round(pw-20-n[2],1)}}}
json.dump({"_note":"Posições em pontos PDF a partir do canto superior esquerdo; y é a linha de base. Geradas a partir da posição dos rótulos impressos em cada formulário original (public/documents/tomografias). Os originais nunca são alterados.",**layout},open(ROOT+'/src/utils/tcLayout.json','w'),ensure_ascii=False,indent=1)
