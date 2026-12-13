import sys, os, importlib
from PIL import Image
G='C:/Users/Themo/Documents/btk-fix/assets/sprites/'; S=sys.argv[1]
sys.path.insert(0,'tools/blender_rig')
for m in ('nm5','nm6'):
    os.environ['MONSTER']=m
    for k in ('report',): sys.modules.pop(k,None)
    import report
    A=report.A; cw,ch=A.GAME['cell']; px=A.ANCHOR[0]-A.GAME['anchor'][0]; py=A.ANCHOR[1]-A.GAME['anchor'][1]
    sheet=Image.new('RGBA',(cw*8,ch))
    for i in range(8):
        p=f'{A.OUT}/frames/walk/{i:02d}.png'; report.repair(p); sheet.paste(Image.open(p).convert('RGBA').crop((px,py,px+cw,py+ch)),(i*cw,0))
    sheet.save(f'{S}/{m}_walk_new.png'); old=Image.open(G+m+'/walk.png').convert('RGBA'); print(m, old.size, sheet.size)
    out=[]
    for i in range(8):
        c=Image.new('RGBA',(cw*2+10,ch+12),(150,160,175,255))
        c.alpha_composite(old.crop((i*cw,0,(i+1)*cw,ch)),(0,12)); c.alpha_composite(sheet.crop((i*cw,0,(i+1)*cw,ch)),(cw+10,12))
        k=3 if m=='nm6' else 5
        c=c.resize((c.width*k,c.height*k),0); out.append(c.convert('RGB'))
    out[0].save(f'{S}/{m}_walk_compare.gif',save_all=True,append_images=out[1:],duration=83,loop=0)
    st=Image.new('RGBA',(cw*4,ch*2),(150,160,175,255))
    for i in range(8): st.alpha_composite(sheet.crop((i*cw,0,(i+1)*cw,ch)),((i%4)*cw,(i//4)*ch))
    k=2 if m=='nm6' else 4
    st.resize((st.width*k,st.height*k),0).save(f'{S}/{m}_walk_check.png')
